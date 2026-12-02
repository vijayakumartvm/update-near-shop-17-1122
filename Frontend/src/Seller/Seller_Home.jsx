
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./Seller_Home.css";

// CATEGORY IMAGES
import categoryFruits from "../Assets/seller_img/category-fruits-vegetables.jpg";
import categoryDairy from "../Assets/seller_img/category-dairy-eggs.jpg";
import categoryBakery from "../Assets/seller_img/category-bakery-snacks.jpg";
import categoryBeverages from "../Assets/seller_img/category-beverages.jpg";
import categoryHousehold from "../Assets/seller_img/category-household-essentials.jpg";
import categoryPersonalCare from "../Assets/seller_img/category-personal-care.jpg";
import categoryGrains from "../Assets/seller_img/category-grains-pulses.jpg";
import categoryFrozen from "../Assets/seller_img/category-frozen-foods.jpg";
import categorySnacks from "../Assets/seller_img/category-snacks-biscuits.jpg";
import categoryOrganic from "../Assets/seller_img/category-organic-products.jpg";
import categoryBaby from "../Assets/seller_img/category-baby-care.jpg";
import categoryOthers from "../Assets/seller_img/category-others.jpg";

// SIDEBAR MENU
const menuItems = [
  { label: "Dashboard", icon: "⌂", path: "/seller/dashboard" },
  { label: "Products", icon: "▣", path: "/seller/products" },
  { label: "Orders", icon: "🛒", path: "/seller/orders" },
  { label: "Customers", icon: "♙", path: "/seller/orders" },
  { label: "Inventory", icon: "▤", path: "/seller/inventory" },
  { label: "Earnings", icon: "₹", path: "/seller/reports" },
  { label: "Store Settings", icon: "⚙", path: "/seller/settings" },
];

// CATEGORY IMAGES
const categories = [
  { name: "Fruits & Vegetables", image: categoryFruits, color: "mint" },
  { name: "Dairy & Eggs", image: categoryDairy, color: "blue" },
  { name: "Bakery & Snacks", image: categoryBakery, color: "cream" },
  { name: "Beverages", image: categoryBeverages, color: "blue" },
  { name: "Household Essentials", image: categoryHousehold, color: "mint" },
  { name: "Personal Care", image: categoryPersonalCare, color: "pink" },
  { name: "Grains & Pulses", image: categoryGrains, color: "cream" },
  { name: "Frozen Foods", image: categoryFrozen, color: "blue" },
  { name: "Snacks & Biscuits", image: categorySnacks, color: "pink" },
  { name: "Organic Products", image: categoryOrganic, color: "mint" },
  { name: "Baby Care", image: categoryBaby, color: "blue" },
  { name: "Others", image: categoryOthers, color: "cream" },
];

// QUICK ACTIONS
const quickActions = [
  {
    title: "Add Product",
    description: "List a new product",
    icon: "+",
    color: "green",
    path: "/seller/add-product",
  },
  {
    title: "Manage Orders",
    description: "View & update orders",
    icon: "🛒",
    color: "blue",
    path: "/seller/orders",
  },
  {
    title: "View Earnings",
    description: "Check your revenue",
    icon: "₹",
    color: "purple",
    path: "/seller/reports",
  },
  {
    title: "Store Settings",
    description: "Update store details",
    icon: "⚙",
    color: "orange",
    path: "/seller/settings",
  },
];

// HELPERS
const getItemStatus = (item) =>
  String(item.sellerStatus || item.status || "pending").toLowerCase();

const isCancelled = (item) =>
  getItemStatus(item) === "cancelled";

const getItemAmount = (item) =>
  Number(
    item.itemTotal ??
    Number(item.price || 0) * Number(item.quantity || 0)
  );

const getProductName = (item) =>
  item.product?.name ||
  item.productName ||
  item.name ||
  "Product";

const getProductId = (item) =>
  item.product?._id ||
  item.product ||
  item.productId ||
  getProductName(item);

const getProductImage = (product) => {
  const image =
    product.images?.[0]?.url ||
    product.images?.[0] ||
    product.image ||
    product.imageUrl;

  if (typeof image === "string") return image;
  return "";
};

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const getOrderDate = (order) =>
  new Date(order.createdAt || order.orderDate || order.date || "");

const getOrderNumber = (order) =>
  order.orderNumber || order._id || "N/A";

const getOrderStatus = (items) => {
  const statuses = items.map(getItemStatus);

  if (statuses.length && statuses.every((s) => s === "cancelled")) {
    return "Cancelled";
  }

  if (
    statuses.length &&
    statuses.every((s) => s === "delivered" || s === "cancelled")
  ) {
    return "Delivered";
  }

  if (statuses.includes("shipped")) return "Shipped";
  if (statuses.includes("processing")) return "Processing";
  if (statuses.includes("accepted")) return "Accepted";

  return "Pending";
};

// DYNAMIC SALES CHART
function SalesChart({ orders, range }) {
  const chartData = useMemo(() => {
    const numberOfDays =
      range === "Last 30 Days" ? 30 :
      range === "Last 90 Days" ? 90 : 7;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days = Array.from({ length: numberOfDays }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (numberOfDays - 1 - index));

      return {
        date,
        amount: 0,
      };
    });

    orders.forEach((order) => {
      const orderDate = getOrderDate(order);

      if (Number.isNaN(orderDate.getTime())) return;

      const day = days.find((item) => {
        return (
          item.date.getFullYear() === orderDate.getFullYear() &&
          item.date.getMonth() === orderDate.getMonth() &&
          item.date.getDate() === orderDate.getDate()
        );
      });

      if (!day) return;

      day.amount += (order.items || [])
        .filter((item) => !isCancelled(item))
        .reduce((sum, item) => sum + getItemAmount(item), 0);
    });

    return days;
  }, [orders, range]);

  const maximum = Math.max(
    ...chartData.map((item) => item.amount),
    1
  );

  const points = chartData.map((item, index) => {
    const x =
      chartData.length === 1
        ? 30
        : 30 + (560 * index) / (chartData.length - 1);

    const y = 160 - (item.amount / maximum) * 125;

    return [x, y];
  });

  const pointString = points.map((point) => point.join(",")).join(" ");

  const areaPath =
    points.length > 0
      ? `M ${points[0][0]} ${points[0][1]} ` +
        points
          .slice(1)
          .map((point) => `L ${point[0]} ${point[1]}`)
          .join(" ") +
        ` L ${points[points.length - 1][0]} 174 L ${points[0][0]} 174 Z`
      : "";

  const maxAmount = Math.max(...chartData.map((item) => item.amount), 0);

  const labelIndexes =
    chartData.length <= 7
      ? chartData.map((_, index) => index)
      : [0, Math.floor(chartData.length / 3), Math.floor((chartData.length * 2) / 3), chartData.length - 1];

  return (
    <div className="ns-chart-wrap">
      <svg
        className="ns-sales-chart"
        viewBox="0 0 620 205"
        role="img"
        aria-label="Sales overview calculated from seller orders"
      >
        <defs>
          <linearGradient
            id="nsSalesFill"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor="#159b65"
              stopOpacity="0.24"
            />
            <stop
              offset="100%"
              stopColor="#159b65"
              stopOpacity="0.015"
            />
          </linearGradient>
        </defs>

        {[20, 55, 90, 125, 160].map((y, index) => (
          <g key={y}>
            <line
              x1="30"
              y1={y}
              x2="600"
              y2={y}
              className="ns-chart-grid"
            />
            <text
              x="3"
              y={y + 4}
              className="ns-chart-y-label"
            >
              {formatCurrency((maxAmount / 4) * (4 - index))}
            </text>
          </g>
        ))}

        {points.length > 0 && (
          <>
            <path d={areaPath} fill="url(#nsSalesFill)" />

            <polyline
              points={pointString}
              fill="none"
              stroke="#149b62"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map(([x, y], index) => (
              <circle
                key={index}
                cx={x}
                cy={y}
                r="3.5"
                fill="#149b62"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            ))}
          </>
        )}

        {labelIndexes.map((index) => (
          <text
            key={index}
            x={points[index]?.[0] || 30}
            y="194"
            textAnchor="middle"
            className="ns-chart-x-label"
          >
            {chartData[index]?.date.toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
            })}
          </text>
        ))}
      </svg>

      {maxAmount === 0 && (
        <p className="ns-empty-state">
          No sales recorded during this period.
        </p>
      )}
    </div>
  );
}

// SELLER DASHBOARD
export default function Seller_Home() {
  const [search, setSearch] = useState("");
  const [range, setRange] = useState("Last 7 Days");
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

  const [dashboardStats, setDashboardStats] = useState({
    totalSales: 0,
    totalOrders: 0,
    activeProducts: 0,
    totalCustomers: 0,
  });

  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [recentOrders, setRecentOrders] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [storeName, setStoreName] = useState("Your Store");
  const [dashboardError, setDashboardError] = useState("");

  // FETCH REAL SELLER DATA
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const token = localStorage.getItem("nearshop-token");

        if (!token) {
          throw new Error(
            "Seller login token not found. Please login again."
          );
        }

        const headers = {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        };

        const [
          ordersResponse,
          productsResponse,
          profileResponse,
        ] = await Promise.all([
          fetch(`${API_URL}/seller-orders`, { headers }),
          fetch(`${API_URL}/products/my-products`, { headers }),
          fetch(`${API_URL}/sellers/profile`, { headers }),
        ]);

        const ordersData = await ordersResponse.json();
        const productsData = await productsResponse.json();

        if (!ordersResponse.ok) {
          throw new Error(
            ordersData.message || "Unable to load seller orders"
          );
        }

        if (!productsResponse.ok) {
          throw new Error(
            productsData.message || "Unable to load seller products"
          );
        }

        const orders = ordersData.orders || [];
        const sellerProducts = productsData.products || [];

        setAllOrders(orders);
        setProducts(sellerProducts);

        if (profileResponse.ok) {
          const profileData = await profileResponse.json();
          setStoreName(
            profileData.seller?.storeName || "Your Store"
          );
        }

        // RECENT ORDERS
        const formattedOrders = orders.map((order) => {
          const items = order.items || [];
          const activeItems = items.filter((item) => !isCancelled(item));

          const amount = activeItems.reduce(
            (sum, item) => sum + getItemAmount(item),
            0
          );

          return {
            id: getOrderNumber(order),
            customer: order.user?.name || "Customer",
            items: activeItems.length,
            amount,
            status: getOrderStatus(items),
            date: getOrderDate(order),
          };
        });

        formattedOrders.sort(
          (a, b) => b.date.getTime() - a.date.getTime()
        );

        setRecentOrders(formattedOrders.slice(0, 5));

        // SALES AND ORDER TOTALS
        const validOrders = orders.filter((order) =>
          (order.items || []).some((item) => !isCancelled(item))
        );

        const totalSales = validOrders.reduce(
          (total, order) =>
            total +
            (order.items || [])
              .filter((item) => !isCancelled(item))
              .reduce((sum, item) => sum + getItemAmount(item), 0),
          0
        );

        // UNIQUE CUSTOMERS
        const customerIds = new Set(
          validOrders
            .map((order) => order.user?._id || order.user)
            .filter(Boolean)
            .map(String)
        );

        setDashboardStats({
          totalSales,
          totalOrders: validOrders.length,
          activeProducts: sellerProducts.filter(
            (product) => product.status === "approved"
          ).length,
          totalCustomers: customerIds.size,
        });

        setDashboardError("");
      } catch (error) {
        console.error("Seller dashboard error:", error);
        setDashboardError(
          error.message || "Unable to load dashboard data."
        );
      } finally {
        setDashboardLoading(false);
      }
    };

    fetchDashboardData();
  }, [API_URL]);

  // SEARCH RECENT ORDERS
  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return recentOrders;

    return recentOrders.filter((order) =>
      `${order.id} ${order.customer} ${order.status}`
        .toLowerCase()
        .includes(query)
    );
  }, [search, recentOrders]);

  // CALCULATE TOP SELLING PRODUCTS FROM REAL ORDERS
  const topProducts = useMemo(() => {
    const productMap = new Map();

    allOrders.forEach((order) => {
      (order.items || []).forEach((item) => {
        if (isCancelled(item)) return;

        const id = String(getProductId(item));
        const existing = productMap.get(id) || {
          id,
          name: getProductName(item),
          sold: 0,
          revenue: 0,
          image:
            item.product?.images?.[0]?.url ||
            item.product?.images?.[0] ||
            item.image ||
            "",
          price: Number(item.price || 0),
        };

        existing.sold += Number(item.quantity || 0);
        existing.revenue += getItemAmount(item);

        productMap.set(id, existing);
      });
    });

    return Array.from(productMap.values())
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 5);
  }, [allOrders]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return topProducts;

    return topProducts.filter((product) =>
      product.name.toLowerCase().includes(query)
    );
  }, [search, topProducts]);

  // DYNAMIC NOTIFICATION COUNT
  const pendingOrdersCount = useMemo(
    () =>
      allOrders.reduce(
        (count, order) =>
          count +
          (order.items || []).filter((item) =>
            ["pending", "processing"].includes(getItemStatus(item))
          ).length,
        0
      ),
    [allOrders]
  );

  return (
    <div className="ns-dashboard">
      {/* SIDEBAR */}
      <aside className="ns-sidebar">
        <Link to="/seller/dashboard" className="ns-brand">
          <span className="ns-brand-icon">🌿</span>

          <span className="ns-brand-copy">
            <strong>NearShop</strong>
            <small>Seller Panel</small>
          </span>
        </Link>

        <nav
          className="ns-sidebar-nav"
          aria-label="Seller navigation"
        >
          {menuItems.map((item, index) => (
            <Link
              to={item.path}
              key={item.label}
              className={`ns-nav-link ${
                index === 0 ? "active" : ""
              }`}
            >
              <span className="ns-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="ns-upgrade-card">
          <div className="ns-upgrade-emoji">🏪</div>

          <h3>Grow your business with NearShop</h3>

          <p>
            More customers. More orders. More growth.
          </p>

          <Link
            to="/seller/settings"
            className="ns-upgrade-button"
          >
            Store Settings
          </Link>
        </div>

        <div className="ns-sidebar-footer">
          © 2026 NearShop
        </div>
      </aside>

      {/* MAIN DASHBOARD */}
      <div className="ns-dashboard-main">
        {/* TOPBAR */}
        <header className="ns-topbar">
          <div className="ns-search-box">
            <span className="ns-search-icon">⌕</span>

            <input
              type="search"
              aria-label="Search products, orders, or customers"
              placeholder="Search products, orders, or customers..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                className="ns-clear-search"
                onClick={() => setSearch("")}
                type="button"
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="ns-topbar-right">
            {/* NOTIFICATIONS */}
            <div className="ns-popover-holder">
              <button
                className="ns-icon-button ns-notification-button"
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  setShowProfile(false);
                }}
              >
                ♧

                {pendingOrdersCount > 0 && (
                  <span className="ns-notification-count">
                    {pendingOrdersCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="ns-popover-menu">
                  <strong>Notifications</strong>

                  <p>
                    {pendingOrdersCount > 0
                      ? `You have ${pendingOrdersCount} order items needing attention.`
                      : "You have no pending order notifications."}
                  </p>

                  <Link to="/seller/orders">
                    View orders
                  </Link>
                </div>
              )}
            </div>

            {/* SELLER PROFILE */}
            <div className="ns-popover-holder">
              <button
                type="button"
                className="ns-profile-button"
                onClick={() => {
                  setShowProfile(!showProfile);
                  setShowNotifications(false);
                }}
              >
                <span className="ns-profile-avatar">♙</span>

                <span className="ns-profile-copy">
                  <strong>{storeName}</strong>
                  <small>Seller</small>
                </span>

                <span className="ns-chevron">⌄</span>
              </button>

              {showProfile && (
                <div className="ns-popover-menu ns-profile-menu">
                  <strong>{storeName}</strong>

                  <Link to="/seller/settings">
                    Store settings
                  </Link>

                  <Link to="/seller/store-setup">
                    Store information
                  </Link>

                  <Link to="/seller/login">
                    Login page
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="ns-content">
          {/* WELCOME SECTION */}
          <section className="ns-welcome">
            <div className="ns-welcome-text">
              <h1>
                Good Morning, Seller! <span>👋</span>
              </h1>

              <p>
                Here's what's happening with your store today.
              </p>
            </div>

            <Link
              to="/seller/add-product"
              className="ns-add-product-button"
            >
              <span>+</span>
              Add Product
            </Link>
          </section>

          {dashboardError && (
            <div className="ns-empty-state" role="alert">
              {dashboardError}
            </div>
          )}

          {/* DASHBOARD STATISTICS */}
          <section
            className="ns-stats-grid"
            aria-label="Store statistics"
          >
            {[
              {
                title: "Total Sales",
                value: formatCurrency(dashboardStats.totalSales),
                icon: "♧",
                color: "green",
              },
              {
                title: "Total Orders",
                value: dashboardStats.totalOrders,
                icon: "▣",
                color: "purple",
              },
              {
                title: "Active Products",
                value: dashboardStats.activeProducts,
                icon: "▧",
                color: "orange",
              },
              {
                title: "Total Customers",
                value: dashboardStats.totalCustomers,
                icon: "♙",
                color: "blue",
              },
            ].map((stat) => (
              <article
                className="ns-stat-card"
                key={stat.title}
              >
                <div className={`ns-stat-icon ${stat.color}`}>
                  {stat.icon}
                </div>

                <div className="ns-stat-details">
                  <p>{stat.title}</p>

                  <h2>
                    {dashboardLoading ? "..." : stat.value}
                  </h2>

                  <small>Live store data</small>
                </div>
              </article>
            ))}
          </section>

          {/* SALES OVERVIEW AND QUICK ACTIONS */}
          <section className="ns-overview-grid">
            <article className="ns-panel ns-sales-panel">
              <div className="ns-panel-header">
                <h2>Sales Overview</h2>

                <select
                  value={range}
                  onChange={(event) =>
                    setRange(event.target.value)
                  }
                  aria-label="Sales chart date range"
                  className="ns-range-select"
                >
                  <option>Last 7 Days</option>
                  <option>Last 30 Days</option>
                  <option>Last 90 Days</option>
                </select>
              </div>

              <SalesChart
                orders={allOrders}
                range={range}
              />
            </article>

            <article className="ns-panel ns-actions-panel">
              <div className="ns-panel-header">
                <h2>Quick Actions</h2>
              </div>

              <div className="ns-actions-grid">
                {quickActions.map((action) => (
                  <Link
                    to={action.path}
                    className={`ns-action-card ${action.color}`}
                    key={action.title}
                  >
                    <span
                      className={`ns-action-icon ${action.color}`}
                    >
                      {action.icon}
                    </span>

                    <span className="ns-action-text">
                      <strong>{action.title}</strong>
                      <small>{action.description}</small>
                    </span>
                  </Link>
                ))}
              </div>
            </article>
          </section>

          {/* CATEGORY SECTION */}
          <section className="ns-panel ns-category-panel">
            <div className="ns-panel-header">
              <h2>Shop by Category</h2>

              <Link
                to="/seller/products"
                className="ns-view-all"
              >
                View All <span>→</span>
              </Link>
            </div>

            <div className="ns-category-grid">
              {categories.map((category) => (
                <Link
                  to="/seller/products"
                  className="ns-category-card"
                  key={category.name}
                >
                  <div
                    className={`ns-category-image ${category.color}`}
                  >
                    <img
                      src={category.image}
                      alt={category.name}
                      loading="lazy"
                    />
                  </div>

                  <span className="ns-category-name">
                    {category.name}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* RECENT ORDERS AND TOP PRODUCTS */}
          <section className="ns-bottom-grid">
            {/* RECENT ORDERS */}
            <article className="ns-panel ns-orders-panel">
              <div className="ns-panel-header">
                <h2>Recent Orders</h2>

                <Link
                  to="/seller/orders"
                  className="ns-view-all"
                >
                  View All <span>→</span>
                </Link>
              </div>

              <div className="ns-table-scroll">
                <table className="ns-orders-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th aria-label="Open order"></th>
                    </tr>
                  </thead>

                  <tbody>
                    {dashboardLoading ? (
                      <tr>
                        <td
                          colSpan="6"
                          className="ns-empty-state"
                        >
                          Loading recent orders...
                        </td>
                      </tr>
                    ) : (
                      <>
                        {filteredOrders.map((order) => (
                          <tr key={order.id}>
                            <td className="ns-order-id">
                              {order.id}
                            </td>

                            <td>
                              <span className="ns-customer-cell">
                                <span className="ns-customer-icon">
                                  ♙
                                </span>

                                {order.customer}
                              </span>
                            </td>

                            <td>{order.items} items</td>

                            <td>
                              {formatCurrency(order.amount)}
                            </td>

                            <td>
                              <span
                                className={`ns-status ${order.status.toLowerCase()}`}
                              >
                                {order.status}
                              </span>
                            </td>

                            <td>
                              <Link
                                to="/seller/orders"
                                className="ns-row-arrow"
                                aria-label={`View order ${order.id}`}
                              >
                                ›
                              </Link>
                            </td>
                          </tr>
                        ))}

                        {filteredOrders.length === 0 && (
                          <tr>
                            <td
                              colSpan="6"
                              className="ns-empty-state"
                            >
                              {dashboardError || "No orders found."}
                            </td>
                          </tr>
                        )}
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            {/* TOP SELLING PRODUCTS */}
            <article className="ns-panel ns-products-panel">
              <div className="ns-panel-header">
                <h2>Top Selling Products</h2>

                <Link
                  to="/seller/products"
                  className="ns-view-all"
                >
                  View All <span>→</span>
                </Link>
              </div>

              <div className="ns-top-products">
                {filteredProducts.map((product, index) => (
                  <div
                    className="ns-top-product"
                    key={product.id}
                  >
                    <div
                      className={`ns-product-thumb ${
                        ["pink", "cream", "blue", "mint", "cream"][index % 5]
                      }`}
                    >
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          loading="lazy"
                        />
                      ) : (
                        <span>🛒</span>
                      )}
                    </div>

                    <div className="ns-product-info">
                      <strong>{product.name}</strong>
                      <small>{product.sold} sold</small>
                    </div>

                    <strong className="ns-product-price">
                      {formatCurrency(product.revenue)}
                    </strong>
                  </div>
                ))}

                {!dashboardLoading && filteredProducts.length === 0 && (
                  <p className="ns-empty-state">
                    No sales data found for your products yet.
                  </p>
                )}
              </div>
            </article>
          </section>

          {/* FOOTER */}
          <footer className="ns-page-footer">
            <span>
              © 2026 NearShop. All rights reserved.
            </span>

            <span>
              Local Stores ♥ Stronger Communities
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
