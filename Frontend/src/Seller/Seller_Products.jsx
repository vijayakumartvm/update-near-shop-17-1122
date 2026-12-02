
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./Seller_Products.css";

import tomatoImage from "../Assets/seller_img/product-fresh-tomatoes.jpg";

const API_URL = "http://localhost:5000/api";

function getToken() {
  return localStorage.getItem("nearshop-token");
}

// Supports image URLs, local paths and image objects
function getImage(product) {
  const image = product.images?.[0] || product.image;

  if (!image) return tomatoImage;

  const imageUrl =
    typeof image === "object"
      ? image.url || image.path || image.secure_url
      : image;

  if (!imageUrl || typeof imageUrl !== "string") {
    return tomatoImage;
  }

  if (
    imageUrl.startsWith("data:") ||
    imageUrl.startsWith("http://") ||
    imageUrl.startsWith("https://")
  ) {
    return imageUrl;
  }

  return imageUrl.startsWith("/")
    ? `http://localhost:5000${imageUrl}`
    : `http://localhost:5000/${imageUrl}`;
}

function getProductStatus(status) {
  const statusMap = {
    approved: "Active",
    pending: "Pending",
    rejected: "Rejected",
    inactive: "Inactive",
  };

  return statusMap[String(status || "").toLowerCase()] || status || "Pending";
}

function getStatusClass(status) {
  const statusMap = {
    Active: "status-active",
    Pending: "status-pending",
    Rejected: "status-rejected",
    Inactive: "status-inactive",
  };

  return statusMap[status] || "status-inactive";
}

// Handles common API response formats
function extractProducts(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.products)) return data.products;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.products)) return data.data.products;
  if (Array.isArray(data?.data?.data)) return data.data.data;

  return [];
}

export default function Seller_Products() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Categories");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [sellerName, setSellerName] = useState("Seller Store");

  // Load seller profile
  async function fetchSellerProfile() {
    try {
      const token = getToken();
      if (!token) return;

      const response = await fetch(`${API_URL}/sellers/profile`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (response.ok && data.seller?.storeName) {
        setSellerName(data.seller.storeName);
      }
    } catch (err) {
      console.error("Seller profile error:", err);
    }
  }

  // Load products from MongoDB
  async function fetchProducts() {
    try {
      setLoading(true);
      setError("");

      const token = getToken();

      if (!token) {
        throw new Error(
          "Seller login token not found. Please log in again."
        );
      }

      const response = await fetch(
        `${API_URL}/products/my-products`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load seller products."
        );
      }

      const productList = extractProducts(data);

      const formattedProducts = productList.map((product) => ({
        ...product,
        id: product._id,
        categoryName:
          typeof product.category === "object"
            ? product.category?.name || "Uncategorized"
            : product.category || "Uncategorized",
        image: getImage(product),
        displayStatus: getProductStatus(product.status),
      }));

      setProducts(formattedProducts);
    } catch (err) {
      console.error("Fetch seller products error:", err);
      setError(err.message || "Unable to load products.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts();
    fetchSellerProfile();
  }, []);

  // Get categories from loaded products
  const categories = useMemo(() => {
    const names = [
      ...new Set(products.map((product) => product.categoryName)),
    ];

    return ["All Categories", ...names];
  }, [products]);

  // Search and filter products
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        String(product.name || "").toLowerCase().includes(query) ||
        String(product._id || "").toLowerCase().includes(query) ||
        String(product.sku || "").toLowerCase().includes(query);

      const matchesCategory =
        category === "All Categories" ||
        product.categoryName === category;

      const stock = Number(product.stock || 0);

      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Low Stock"
          ? stock > 0 && stock <= 5
          : statusFilter === "Out of Stock"
          ? stock === 0
          : product.displayStatus === statusFilter);

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, search, category, statusFilter]);

  // Dashboard counts
  const activeCount = products.filter(
    (product) => product.displayStatus === "Active"
  ).length;

  const lowStockCount = products.filter((product) => {
    const stock = Number(product.stock || 0);
    return stock > 0 && stock <= 5;
  }).length;

  const outOfStockCount = products.filter(
    (product) => Number(product.stock || 0) === 0
  ).length;

  // Delete product from MongoDB
  async function deleteProduct(id) {
    const product = products.find((item) => item.id === id);

    if (!product) return;

    const confirmed = window.confirm(
      `Delete "${product.name}" from your product list?`
    );

    if (!confirmed) return;

    try {
      const token = getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      setDeletingId(id);
      setError("");
      setNotice("");

      const response = await fetch(`${API_URL}/products/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete product.");
      }

      setProducts((current) =>
        current.filter((item) => item.id !== id)
      );

      setNotice("Product deleted successfully.");
    } catch (err) {
      console.error("Delete product error:", err);
      setError(err.message || "Product could not be deleted.");
    } finally {
      setDeletingId(null);
    }
  }

  function resetFilters() {
    setSearch("");
    setCategory("All Categories");
    setStatusFilter("All");
  }

  return (
    <div className="nsp-page">
      {/* SIDEBAR */}
      <aside className="nsp-sidebar">
        <Link to="/seller/dashboard" className="nsp-logo">
          <span className="nsp-logo-icon">🌿</span>
          <span>
            <strong>NearShop</strong>
            <small>Seller Panel</small>
          </span>
        </Link>

        <nav className="nsp-navigation">
          <Link to="/seller/dashboard" className="nsp-nav-item">
            <span>⌂</span> Dashboard
          </Link>

          <Link
            to="/seller/products"
            className="nsp-nav-item nsp-nav-active"
          >
            <span>▣</span> Products
          </Link>

          <Link to="/seller/orders" className="nsp-nav-item">
            <span>🛒</span> Orders
          </Link>

          <Link to="/seller/inventory" className="nsp-nav-item">
            <span>▤</span> Inventory
          </Link>

          <Link to="/seller/reports" className="nsp-nav-item">
            <span>₹</span> Earnings
          </Link>

          <Link to="/seller/settings" className="nsp-nav-item">
            <span>⚙</span> Store Settings
          </Link>
        </nav>

        <div className="nsp-sidebar-promo">
          <span>🏪</span>
          <h3>Grow your business with NearShop</h3>
          <p>Reach more customers with your local store.</p>
          <Link to="/seller/settings">Explore Settings</Link>
        </div>

        <small className="nsp-sidebar-footer">
          © 2026 NearShop
        </small>
      </aside>

      {/* MAIN CONTENT */}
      <main className="nsp-main">
        <header className="nsp-header">
          <div className="nsp-mobile-brand">🌿 NearShop</div>

          <div className="nsp-header-search">
            <span>⌕</span>
            <input
              type="search"
              placeholder="Search products..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search products"
            />
          </div>

          <div className="nsp-account">
            <span className="nsp-account-avatar">♙</span>
            <span>
              <strong>{sellerName}</strong>
              <small>Seller account</small>
            </span>
          </div>
        </header>

        <div className="nsp-content">
          <div className="nsp-page-heading">
            <div>
              <h1>Product Management</h1>
              <p>
                Manage your products, prices, availability and stock.
              </p>
            </div>

            <Link to="/seller/add-product" className="nsp-add-button">
              <span>＋</span> Add New Product
            </Link>
          </div>

          {notice && (
            <div className="nsp-notice" role="status">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Dismiss message"
              >
                ×
              </button>
            </div>
          )}

          {error && (
            <div className="nsp-notice" role="alert">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
              >
                ×
              </button>
            </div>
          )}

          {/* SUMMARY CARDS */}
          <section className="nsp-summary-grid">
            <article className="nsp-summary-card">
              <div className="nsp-summary-icon summary-green">▣</div>
              <div>
                <span>Total Products</span>
                <strong>{products.length}</strong>
                <small>Products in your list</small>
              </div>
            </article>

            <article className="nsp-summary-card">
              <div className="nsp-summary-icon summary-blue">✓</div>
              <div>
                <span>Active Products</span>
                <strong>{activeCount}</strong>
                <small>Approved products</small>
              </div>
            </article>

            <article className="nsp-summary-card">
              <div className="nsp-summary-icon summary-orange">!</div>
              <div>
                <span>Low Stock</span>
                <strong>{lowStockCount}</strong>
                <small>5 units or fewer</small>
              </div>
            </article>

            <article className="nsp-summary-card">
              <div className="nsp-summary-icon summary-red">×</div>
              <div>
                <span>Out of Stock</span>
                <strong>{outOfStockCount}</strong>
                <small>Restocking required</small>
              </div>
            </article>
          </section>

          {/* PRODUCT TABLE */}
          <section className="nsp-product-panel">
            <div className="nsp-panel-heading">
              <div>
                <h2>Your Products</h2>
                <p>
                  Showing {filteredProducts.length} of {products.length} products
                </p>
              </div>
            </div>

            <div className="nsp-filters">
              <div className="nsp-filter-search">
                <span>⌕</span>
                <input
                  type="search"
                  placeholder="Search by name or product ID"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                aria-label="Filter by category"
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by product status"
              >
                <option value="All">All Status</option>
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
                <option value="Inactive">Inactive</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>

              <button
                className="nsp-reset-button"
                type="button"
                onClick={resetFilters}
              >
                Reset
              </button>
            </div>

            <div className="nsp-table-scroll">
              <table className="nsp-product-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Product ID</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Sold</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="8" className="nsp-no-products">
                        Loading your products...
                      </td>
                    </tr>
                  ) : filteredProducts.length > 0 ? (
                    filteredProducts.map((product) => (
                      <tr key={product.id}>
                        <td>
                          <div className="nsp-product-cell">
                            <img
                              src={product.image}
                              alt={product.name || "Product"}
                              className="nsp-product-image"
                              loading="lazy"
                              onError={(event) => {
                                event.currentTarget.src = tomatoImage;
                              }}
                            />
                            <strong>{product.name}</strong>
                          </div>
                        </td>

                        <td className="nsp-product-id">
                          {product.sku || product.id?.slice(-8)}
                        </td>

                        <td>{product.categoryName}</td>

                        <td className="nsp-price">
                          ₹{Number(product.price || 0).toLocaleString("en-IN")}
                        </td>

                        <td>
                          <span
                            className={`nsp-stock ${
                              Number(product.stock) === 0
                                ? "stock-empty"
                                : Number(product.stock) <= 5
                                ? "stock-low"
                                : "stock-good"
                            }`}
                          >
                            {product.stock ?? 0} units
                          </span>
                        </td>

                        <td>{product.sold ?? 0}</td>

                        <td>
                          <span
                            className={`nsp-status-button ${getStatusClass(
                              product.displayStatus
                            )}`}
                          >
                            <span />
                            {product.displayStatus}
                          </span>
                        </td>

                        <td>
                          <div className="nsp-row-actions">
                            <Link
                              to={`/seller/products/edit/${product.id}`}
                              className="nsp-edit-button"
                              aria-label={`Edit ${product.name}`}
                              title="Edit product"
                            >
                              ✎
                            </Link>

                            <button
                              type="button"
                              className="nsp-delete-button"
                              onClick={() => deleteProduct(product.id)}
                              disabled={deletingId === product.id}
                              aria-label={`Delete ${product.name}`}
                              title="Delete product"
                            >
                              {deletingId === product.id ? "..." : "🗑"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="8" className="nsp-no-products">
                        <span>📦</span>
                        <strong>
                          {products.length === 0
                            ? "No products added yet"
                            : "No products found"}
                        </strong>
                        <p>
                          {products.length === 0
                            ? "Add your first product to get started."
                            : "Try changing your search or filters."}
                        </p>
                        <button type="button" onClick={resetFilters}>
                          Clear Filters
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="nsp-table-footer">
              <span>{filteredProducts.length} products displayed</span>
              <Link to="/seller/add-product">
                ＋ Add another product
              </Link>
            </div>
          </section>

          {/* FOOTER */}
          <footer className="nsp-footer">
            <span>© 2026 NearShop. All rights reserved.</span>
            <span>Local Stores ♥ Stronger Communities</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
