
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  ShoppingCart,
  Store,
  Users,
  Wallet,
  TrendingUp,
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  MoreHorizontal,
  Clock3,
  CheckCircle2,
} from "lucide-react";

import "./Admin_Dashboard.css";

const API_URL = "http://localhost:5000/api";

const stats = [
  {
    title: "Total Revenue",
    icon: Wallet,
    color: "green",
  },
  {
    title: "Total Orders",
    icon: ShoppingCart,
    color: "orange",
  },
  {
    title: "Active Sellers",
    icon: Store,
    color: "blue",
  },
  {
    title: "Total Customers",
    icon: Users,
    color: "purple",
  },
];

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

function formatDate(value) {
  if (!value) return "N/A";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getStatus(value) {
  const status = String(value || "Pending").toLowerCase();

  return status.charAt(0).toUpperCase() + status.slice(1);
}

function Admin_Dashboard() {
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // LOAD ADMIN DASHBOARD DATA
  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const token = localStorage.getItem("nearshopAdminToken");

        if (!token) {
          throw new Error("Admin login token not found. Please login again.");
        }

        const response = await fetch(
          `${API_URL}/admin/dashboard`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to load dashboard.");
        }

        setDashboardData(data);
      } catch (err) {
        console.error("Admin dashboard error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  const statistics = dashboardData?.statistics || {};

  const recentOrders = dashboardData?.recentOrders || [];

  const pendingShops =
    dashboardData?.pendingSellerApplications || [];

  // MONTHLY SALES CHART
  const chartSales = useMemo(() => {
    const monthlyData = dashboardData?.monthlySales || [];

    return Array.from({ length: 12 }, (_, index) => {
      const monthData = monthlyData.find(
        (item) => Number(item?._id?.month) === index + 1
      );

      return {
        month: new Date(2000, index).toLocaleString("en-IN", {
          month: "short",
        }),
        revenue: Number(monthData?.revenue || 0),
      };
    });
  }, [dashboardData]);

  const maxRevenue = Math.max(
    ...chartSales.map((item) => item.revenue),
    1
  );

  const chartPoints = chartSales.map((point, index) => {
    const x = index * (700 / 11);
    const y = 220 - (point.revenue / maxRevenue) * 190;

    return { ...point, x, y };
  });

  const chartPath = chartPoints
    .map((point, index) => {
      return `${index === 0 ? "M" : "L"}${point.x} ${point.y}`;
    })
    .join(" ");

  const chartAreaPath =
    `${chartPath} L700 220 L0 220 Z`;

  // ORDER STATUS SUMMARY
  const orderStatusData = dashboardData?.orderStatus || [];

  const statusCounts = {
    Delivered: 0,
    Processing: 0,
    Pending: 0,
    Cancelled: 0,
  };

  orderStatusData.forEach((item) => {
    const status = getStatus(item._id);

    if (statusCounts[status] !== undefined) {
      statusCounts[status] += Number(item.count || 0);
    }
  });

  const totalOrders = Number(statistics.totalOrders || 0);

  const orderBreakdown = [
    {
      label: "Delivered",
      count: statusCounts.Delivered,
      color: "delivered",
    },
    {
      label: "Processing",
      count: statusCounts.Processing,
      color: "processing",
    },
    {
      label: "Pending",
      count: statusCounts.Pending,
      color: "pending",
    },
    {
      label: "Cancelled",
      count: statusCounts.Cancelled,
      color: "cancelled",
    },
  ].map((item) => ({
    ...item,
    percentage:
      totalOrders > 0
        ? `${((item.count / totalOrders) * 100).toFixed(1)}%`
        : "0%",
  }));

  const deliveredCount = statusCounts.Delivered;

  const deliveredPercentage =
    totalOrders > 0
      ? ((deliveredCount / totalOrders) * 100).toFixed(1)
      : "0.0";

  // DASHBOARD CARDS
  const dashboardStats = stats.map((stat) => {
    let value = 0;

    if (stat.title === "Total Revenue") {
      value = formatCurrency(statistics.revenue);
    } else if (stat.title === "Total Orders") {
      value = totalOrders.toLocaleString("en-IN");
    } else if (stat.title === "Active Sellers") {
      value = Number(statistics.activeSellers || 0).toLocaleString("en-IN");
    } else if (stat.title === "Total Customers") {
      value = Number(statistics.totalCustomers || 0).toLocaleString("en-IN");
    }

    return { ...stat, value };
  });

  // RECENT ORDER DISPLAY
  function getOrderProduct(order) {
    const items = Array.isArray(order.items) ? order.items : [];

    if (items.length === 0) return "Grocery Order";

    const firstItem = items[0];

    return (
      firstItem?.product?.name ||
      firstItem?.name ||
      firstItem?.productName ||
      "Grocery Order"
    );
  }

  function getOrderItemCount(order) {
    const items = Array.isArray(order.items) ? order.items : [];

    if (items.length === 0) return "Order";

    const quantity = items.reduce(
      (total, item) => total + Number(item.quantity || 1),
      0
    );

    return `${quantity} item${quantity === 1 ? "" : "s"}`;
  }

  function getOrderId(order) {
    const id = order._id || order.id || "";

    return `#${String(id).slice(-8).toUpperCase()}`;
  }

  function getCustomerName(order) {
    return (
      order.user?.name ||
      order.customer?.name ||
      "Customer"
    );
  }

  function getInitials(name) {
    return String(name)
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
  }

  // LOADING
  if (loading) {
    return (
      <div className="near-dashboard">
        <p>Loading admin dashboard...</p>
      </div>
    );
  }

  // ERROR
  if (error) {
    return (
      <div className="near-dashboard">
        <h2>Unable to load dashboard</h2>
        <p>{error}</p>

        <button
          type="button"
          onClick={() => window.location.reload()}
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="near-dashboard">
      {/* DASHBOARD HEADING */}
      <section className="nd-welcome">
        <div>
          <span className="nd-eyebrow">
            MARKETPLACE OVERVIEW
          </span>

          <h2>Dashboard Overview</h2>

          <p>
            Here’s what’s happening with your grocery marketplace today.
          </p>
        </div>

        <div className="nd-date-button">
          <CalendarDays size={17} />
          <span>This Year</span>
          <ChevronDown size={15} />
        </div>
      </section>

      {/* STATISTICS CARDS */}
      <section className="nd-stats-grid">
        {dashboardStats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article className="nd-stat-card" key={stat.title}>
              <div className={`nd-stat-icon ${stat.color}`}>
                <Icon size={22} strokeWidth={2} />
              </div>

              <div className="nd-stat-body">
                <p>{stat.title}</p>
                <h3>{stat.value}</h3>

                <div className="nd-stat-growth">
                  <span>Live database data</span>
                </div>
              </div>

              <div
                className={`nd-mini-chart ${stat.color}`}
                aria-hidden="true"
              >
                {[29, 44, 36, 56, 47, 69, 62, 91].map(
                  (height, index) => (
                    <span
                      key={index}
                      style={{ height: `${height}%` }}
                    />
                  )
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* ANALYTICS */}
      <section className="nd-analytics-grid">
        {/* SALES OVERVIEW */}
        <article className="nd-panel nd-sales-panel">
          <div className="nd-panel-heading">
            <div>
              <h3>Sales Overview</h3>
              <p>Monthly marketplace revenue</p>
            </div>

            <div className="nd-period-button">
              This Year <ChevronDown size={14} />
            </div>
          </div>

          <div className="nd-chart-summary">
            <span className="nd-chart-dot" />
            <span>Revenue</span>

            <strong>
              {formatCurrency(statistics.revenue)}
            </strong>

            <span className="nd-chart-growth">
              <TrendingUp size={14} />
              Current year
            </span>
          </div>

          <div className="nd-sales-chart">
            <div className="nd-chart-y-axis">
              {[1, 0.75, 0.5, 0.25, 0].map((fraction) => (
                <span key={fraction}>
                  {formatCurrency(maxRevenue * fraction)}
                </span>
              ))}
            </div>

            <div className="nd-chart-plot">
              <div className="nd-chart-grid">
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>

              <svg
                className="nd-chart-svg"
                viewBox="0 0 700 220"
                preserveAspectRatio="none"
                role="img"
                aria-label="Monthly marketplace revenue chart"
              >
                <defs>
                  <linearGradient
                    id="ndSalesGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#2e9b53"
                      stopOpacity="0.22"
                    />

                    <stop
                      offset="100%"
                      stopColor="#2e9b53"
                      stopOpacity="0.01"
                    />
                  </linearGradient>
                </defs>

                <path
                  d={chartAreaPath}
                  fill="url(#ndSalesGradient)"
                />

                <polyline
                  points={chartPoints
                    .map((point) => `${point.x},${point.y}`)
                    .join(" ")}
                  fill="none"
                  stroke="#218447"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />

                {chartPoints.map((point) => (
                  <circle
                    key={point.month}
                    cx={point.x}
                    cy={point.y}
                    r="4"
                    fill="#ffffff"
                    stroke="#218447"
                    strokeWidth="2.5"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>

              <div className="nd-chart-months">
                {chartSales.map((point) => (
                  <span key={point.month}>
                    {point.month}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </article>

        {/* ORDER STATUS */}
        <article className="nd-panel nd-order-status-panel">
          <div className="nd-panel-heading">
            <div>
              <h3>Order Status</h3>
              <p>Track marketplace order fulfilment</p>
            </div>

            <button
              type="button"
              className="nd-more-button"
              aria-label="View reports"
              onClick={() => navigate("/admin/reports")}
            >
              <MoreHorizontal size={20} />
            </button>
          </div>

          <div className="nd-status-hero">
            <div
              className="nd-donut"
              style={{
                background: `conic-gradient(
                  #269b58 ${deliveredPercentage}%,
                  #e9a23b ${deliveredPercentage}% 80%,
                  #e6e9ed 80% 100%
                )`,
              }}
            >
              <div className="nd-donut-center">
                <strong>
                  {totalOrders.toLocaleString("en-IN")}
                </strong>
                <span>Total Orders</span>
              </div>
            </div>

            <div className="nd-status-summary">
              <span className="nd-summary-label">
                ORDERS COMPLETED
              </span>

              <h2>
                {deliveredCount.toLocaleString("en-IN")}{" "}
                <small>/ {totalOrders.toLocaleString("en-IN")}</small>
              </h2>

              <p>
                <CheckCircle2 size={14} />
                {deliveredPercentage}% delivered
              </p>
            </div>
          </div>

          <div className="nd-status-details">
            {orderBreakdown.map((item) => (
              <div className="nd-status-row" key={item.label}>
                <div className="nd-status-row-heading">
                  <span className={`nd-status-dot ${item.color}`} />

                  <span className="nd-status-row-label">
                    {item.label}
                  </span>

                  <strong>
                    {item.count.toLocaleString("en-IN")}
                  </strong>

                  <small>{item.percentage}</small>
                </div>

                <div
                  className="nd-status-track"
                  role="progressbar"
                  aria-label={`${item.label} orders`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Number.parseFloat(item.percentage)}
                >
                  <span
                    className={`nd-status-fill ${item.color}`}
                    style={{ width: item.percentage }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="nd-status-bottom">
            <div>
              <span className="nd-status-bottom-icon pending-icon">
                <Clock3 size={17} />
              </span>

              <div>
                <small>Pending Orders</small>
                <strong>{statusCounts.Pending}</strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/admin/reports")}
            >
              View Details <ArrowRight size={14} />
            </button>
          </div>
        </article>
      </section>

      {/* RECENT ORDERS AND SELLER APPROVALS */}
      <div className="nd-bottom-grid">
        {/* RECENT ORDERS */}
        <section className="nd-panel nd-table-panel">
          <div className="nd-panel-heading nd-table-heading">
            <div>
              <h3>Recent Orders</h3>
              <p>Latest customer purchases across the marketplace</p>
            </div>

            <button
              type="button"
              className="nd-view-all"
              onClick={() => navigate("/admin/reports")}
            >
              View Reports <ArrowRight size={15} />
            </button>
          </div>

          <div className="nd-table-scroll">
            <table className="nd-table nd-recent-orders-table">
              <thead>
                <tr>
                  <th>ORDER ID</th>
                  <th>PRODUCT</th>
                  <th>CUSTOMER</th>
                  <th>AMOUNT</th>
                  <th>STATUS</th>
                  <th>DATE</th>
                </tr>
              </thead>

              <tbody>
                {recentOrders.length > 0 ? (
                  recentOrders.map((order) => {
                    const customer = getCustomerName(order);
                    const status = getStatus(order.orderStatus);

                    return (
                      <tr key={order._id}>
                        <td className="nd-order-id">
                          {getOrderId(order)}
                        </td>

                        <td>
                          <div className="nd-product-cell">
                            <span className="nd-product-image">
                              🛒
                            </span>

                            <div className="nd-product-details">
                              <strong>{getOrderProduct(order)}</strong>
                              <small>{getOrderItemCount(order)}</small>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div className="nd-customer">
                            <span className="nd-customer-avatar">
                              {getInitials(customer)}
                            </span>

                            <strong>{customer}</strong>
                          </div>
                        </td>

                        <td className="nd-amount">
                          {formatCurrency(order.totalAmount)}
                        </td>

                        <td>
                          <span
                            className={`nd-order-badge ${status.toLowerCase()}`}
                          >
                            {status}
                          </span>
                        </td>

                        <td className="nd-muted">
                          {formatDate(order.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="6">
                      No orders found in the database.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* PENDING SHOP APPROVALS */}
        <section className="nd-panel nd-table-panel nd-approvals-panel">
          <div className="nd-panel-heading nd-table-heading">
            <div>
              <h3>Pending Shop Approvals</h3>
              <p>Review applications from local grocery stores</p>
            </div>

            <button
              type="button"
              className="nd-view-all"
              onClick={() => navigate("/admin/shop-approvals")}
            >
              View All <ArrowRight size={15} />
            </button>
          </div>

          <div className="nd-table-scroll">
            <table className="nd-table">
              <thead>
                <tr>
                  <th>SHOP</th>
                  <th>OWNER</th>
                  <th>APPLIED ON</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {pendingShops.length > 0 ? (
                  pendingShops.map((shop, index) => {
                    const shopName = shop.storeName || "New Store";
                    const owner = shop.user?.name || "Store Owner";

                    const initials = getInitials(shopName);

                    const colors = [
                      "shop-green",
                      "shop-orange",
                      "shop-yellow",
                      "shop-blue",
                    ];

                    return (
                      <tr key={shop._id}>
                        <td>
                          <div className="nd-shop">
                            <span
                              className={`nd-shop-avatar ${colors[index % colors.length]}`}
                            >
                              {initials}
                            </span>

                            <strong>{shopName}</strong>
                          </div>
                        </td>

                        <td>{owner}</td>

                        <td className="nd-muted">
                          {formatDate(shop.createdAt)}
                        </td>

                        <td>
                          <span className="nd-shop-pending">
                            <Clock3 size={12} />
                            Pending
                          </span>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="nd-review-button"
                            onClick={() =>
                              navigate("/admin/shop-approvals")
                            }
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="5">
                      No pending seller applications.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="nd-demo-note">
            <CheckCircle2 size={16} />

            <span>
              Showing live orders and seller applications from MongoDB.
              Pending applications: {statistics.pendingSellers || 0}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Admin_Dashboard;
