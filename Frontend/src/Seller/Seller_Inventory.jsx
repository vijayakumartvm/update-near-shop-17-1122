
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./Seller_Inventory.css";

const API_URL = "http://localhost:5000/api";
const LOW_STOCK_LIMIT = 5;

// Get logged-in seller token
function getToken() {
  return localStorage.getItem("nearshop-token");
}

// Get product ID
function getId(product) {
  return String(
    product._id ?? product.id ?? product.productId ?? ""
  );
}

// Get product stock
function getStock(product) {
  const stock = Number(product.stock ?? 0);

  return Number.isFinite(stock) && stock >= 0 ? stock : 0;
}

// Get stock status
function getStockStatus(stock) {
  if (stock === 0) return "Out of Stock";
  if (stock <= LOW_STOCK_LIMIT) return "Low Stock";

  return "In Stock";
}

export default function Seller_Inventory() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("All");
  const [stockDrafts, setStockDrafts] = useState({});
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  // Load seller products from MongoDB
  async function refreshInventory(showNotice = true) {
    try {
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
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not load inventory."
        );
      }

      const productList = Array.isArray(data)
        ? data
        : data.products || data.data || [];

      const formattedProducts = productList.map((product) => ({
        ...product,

        category:
          typeof product.category === "object"
            ? product.category?.name || "Uncategorized"
            : product.category || "Uncategorized",

        image:
          product.image ||
          (Array.isArray(product.images)
            ? product.images[0]
            : "") ||
          "",
      }));

      setProducts(formattedProducts);
      setStockDrafts({});

      if (showNotice) {
        setNotice(
          "Inventory refreshed successfully from MongoDB."
        );
      }
    } catch (error) {
      console.error("Inventory loading error:", error);

      setNotice(
        error.message || "Unable to load inventory."
      );
    } finally {
      setLoading(false);
    }
  }

  // Load inventory when page opens
  useEffect(() => {
    refreshInventory(false);
  }, []);

  // Inventory calculations
  const totalUnits = products.reduce(
    (total, product) => total + getStock(product),
    0
  );

  const lowStockCount = products.filter((product) => {
    const stock = getStock(product);

    return stock > 0 && stock <= LOW_STOCK_LIMIT;
  }).length;

  const outOfStockCount = products.filter(
    (product) => getStock(product) === 0
  ).length;

  // Search and filter products
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !query ||
        String(product.name || "")
          .toLowerCase()
          .includes(query) ||
        String(product.category || "")
          .toLowerCase()
          .includes(query) ||
        getId(product).toLowerCase().includes(query);

      const stock = getStock(product);
      const status = getStockStatus(stock);

      const matchesFilter =
        stockFilter === "All" ||
        status === stockFilter;

      return matchesSearch && matchesFilter;
    });
  }, [products, search, stockFilter]);

  // Update stock input draft
  function updateDraft(id, value) {
    setStockDrafts((current) => ({
      ...current,
      [id]: value,
    }));
  }

  // Save stock to MongoDB
  async function saveStock(product) {
    const id = getId(product);

    if (!id) {
      setNotice("Product ID is missing.");
      return;
    }

    const rawValue =
      stockDrafts[id] ?? String(getStock(product));

    if (
      String(rawValue).trim() === "" ||
      !Number.isInteger(Number(rawValue)) ||
      Number(rawValue) < 0
    ) {
      setNotice(
        "Enter a valid whole-number stock quantity of 0 or more."
      );
      return;
    }

    try {
      const token = getToken();

      if (!token) {
        throw new Error(
          "Seller login token not found. Please log in again."
        );
      }

      setSavingId(id);

      const response = await fetch(
        `${API_URL}/products/${id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            stock: Number(rawValue),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Stock update failed."
        );
      }

      await refreshInventory(false);

      setNotice(
        `${product.name || "Product"} stock updated successfully.`
      );
    } catch (error) {
      console.error("Stock update error:", error);

      setNotice(
        error.message || "Could not update stock."
      );
    } finally {
      setSavingId("");
    }
  }

  // Increase or decrease stock
  async function adjustStock(product, amount) {
    const id = getId(product);

    if (!id) {
      setNotice("Product ID is missing.");
      return;
    }

    const newStock = Math.max(
      0,
      getStock(product) + amount
    );

    try {
      const token = getToken();

      if (!token) {
        throw new Error(
          "Seller login token not found. Please log in again."
        );
      }

      setSavingId(id);

      const response = await fetch(
        `${API_URL}/products/${id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            stock: newStock,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not update stock."
        );
      }

      await refreshInventory(false);

      setNotice(
        `${product.name || "Product"} stock updated to ${newStock}.`
      );
    } catch (error) {
      console.error("Quick stock update error:", error);

      setNotice(
        error.message || "Could not update stock."
      );
    } finally {
      setSavingId("");
    }
  }

  return (
    <div className="nsi-page">

      {/* SIDEBAR */}
      <aside className="nsi-sidebar">

        <Link to="/seller/dashboard" className="nsi-brand">
          <span className="nsi-brand-icon">🌿</span>

          <span>
            <strong>NearShop</strong>
            <small>Seller Panel</small>
          </span>
        </Link>

        <nav
          className="nsi-navigation"
          aria-label="Seller navigation"
        >
          <Link
            to="/seller/dashboard"
            className="nsi-nav-link"
          >
            <span>⌂</span> Dashboard
          </Link>

          <Link
            to="/seller/products"
            className="nsi-nav-link"
          >
            <span>▣</span> Products
          </Link>

          <Link
            to="/seller/orders"
            className="nsi-nav-link"
          >
            <span>🛒</span> Orders
          </Link>

          <Link
            to="/seller/inventory"
            className="nsi-nav-link active"
          >
            <span>▤</span> Inventory
          </Link>

          <Link
            to="/seller/reports"
            className="nsi-nav-link"
          >
            <span>₹</span> Earnings
          </Link>

          <Link
            to="/seller/settings"
            className="nsi-nav-link"
          >
            <span>⚙</span> Store Settings
          </Link>
        </nav>

        <div className="nsi-promo">
          <span>🏪</span>

          <h3>Keep your store well stocked</h3>

          <p>
            Monitor quantities and restock products before
            they run out.
          </p>

          <Link to="/seller/products">
            Manage Products
          </Link>
        </div>

        <small className="nsi-sidebar-footer">
          © 2026 NearShop
        </small>

      </aside>

      {/* MAIN CONTENT */}
      <main className="nsi-main">

        {/* TOPBAR */}
        <header className="nsi-topbar">

          <div className="nsi-store-profile">
            <span className="nsi-avatar">♙</span>

            <span>
              <strong>Fresh Basket Store</strong>
              <small>Seller account</small>
            </span>
          </div>

          <Link
            to="/seller/settings"
            className="nsi-account-link"
          >
            ⚙ Store Settings
          </Link>

        </header>

        <div className="nsi-content">

          {/* PAGE HEADING */}
          <section className="nsi-heading">

            <div>
              <p className="nsi-eyebrow">
                STOCK MANAGEMENT
              </p>

              <h1>Inventory Management</h1>

              <p>
                Monitor available stock and keep your products
                ready for customer orders.
              </p>
            </div>

            <div className="nsi-heading-actions">

              <button
                type="button"
                className="nsi-secondary-button"
                onClick={() => refreshInventory(true)}
                disabled={loading}
              >
                ↻ Refresh
              </button>

              <Link
                to="/seller/add-product"
                className="nsi-primary-button"
              >
                ＋ Add Product
              </Link>

            </div>

          </section>

          {/* NOTIFICATION */}
          {notice && (
            <div className="nsi-notice" role="status">

              <span>{notice}</span>

              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Dismiss notification"
              >
                ×
              </button>

            </div>
          )}

          {/* INVENTORY STATISTICS */}
          <section className="nsi-stats">

            <article className="nsi-stat-card">

              <span className="nsi-stat-icon total">
                ▣
              </span>

              <div>
                <small>Total Products</small>
                <strong>{products.length}</strong>
                <span>Products listed</span>
              </div>

            </article>

            <article className="nsi-stat-card">

              <span className="nsi-stat-icon units">
                ▤
              </span>

              <div>
                <small>Total Stock Units</small>

                <strong>
                  {totalUnits.toLocaleString("en-IN")}
                </strong>

                <span>Across all products</span>
              </div>

            </article>

            <article className="nsi-stat-card">

              <span className="nsi-stat-icon low">
                !
              </span>

              <div>
                <small>Low Stock</small>
                <strong>{lowStockCount}</strong>

                <span>
                  1–{LOW_STOCK_LIMIT} units remaining
                </span>
              </div>

            </article>

            <article className="nsi-stat-card">

              <span className="nsi-stat-icon empty">
                ×
              </span>

              <div>
                <small>Out of Stock</small>
                <strong>{outOfStockCount}</strong>
                <span>Restocking required</span>
              </div>

            </article>

          </section>

          {/* STOCK OVERVIEW */}
          <section className="nsi-panel">

            <div className="nsi-panel-heading">

              <div>
                <h2>Stock Overview</h2>

                <p>
                  {filteredProducts.length} of{" "}
                  {products.length} products shown
                </p>
              </div>

            </div>

            {/* SEARCH AND FILTER */}
            <div className="nsi-filters">

              <div className="nsi-search">

                <span>⌕</span>

                <input
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search product name, category or ID..."
                  aria-label="Search inventory"
                />

              </div>

              <select
                value={stockFilter}
                onChange={(event) =>
                  setStockFilter(event.target.value)
                }
                aria-label="Filter inventory by stock status"
              >
                <option value="All">
                  All Stock Statuses
                </option>

                <option value="In Stock">
                  In Stock
                </option>

                <option value="Low Stock">
                  Low Stock
                </option>

                <option value="Out of Stock">
                  Out of Stock
                </option>

              </select>

            </div>

            {/* INVENTORY TABLE */}
            <div className="nsi-table-scroll">

              <table className="nsi-table">

                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Product ID</th>
                    <th>Category</th>
                    <th>Stock Quantity</th>
                    <th>Stock Status</th>
                    <th>Price</th>
                    <th>Quick Adjust</th>
                    <th>Update</th>
                  </tr>
                </thead>

                <tbody>

                  {loading ? (

                    <tr>
                      <td
                        colSpan="8"
                        className="nsi-empty"
                      >
                        Loading inventory from MongoDB...
                      </td>
                    </tr>

                  ) : (

                    <>
                      {filteredProducts.map((product, index) => {
                        const id =
                          getId(product) || `row-${index}`;

                        const stock = getStock(product);

                        const status =
                          getStockStatus(stock);

                        const isSaving = savingId === id;

                        return (
                          <tr key={id}>

                            {/* PRODUCT */}
                            <td>
                              <div className="nsi-product-cell">

                                <div className="nsi-product-thumb">

                                  <span aria-hidden="true">
                                    🛒
                                  </span>

                                  {product.image && (
                                    <img
                                      src={product.image}
                                      alt=""
                                      loading="lazy"
                                      onError={(event) => {
                                        event.currentTarget.style.display =
                                          "none";
                                      }}
                                    />
                                  )}

                                </div>

                                <div>
                                  <strong>
                                    {product.name ||
                                      "Unnamed Product"}
                                  </strong>

                                  <small>
                                    {product.unit || "units"}
                                  </small>
                                </div>

                              </div>
                            </td>

                            {/* PRODUCT ID */}
                            <td className="nsi-product-id">
                              {id || "—"}
                            </td>

                            {/* CATEGORY */}
                            <td>
                              {product.category ||
                                "Uncategorized"}
                            </td>

                            {/* STOCK INPUT */}
                            <td>

                              <div className="nsi-stock-input">

                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={
                                    stockDrafts[id] !== undefined
                                      ? stockDrafts[id]
                                      : stock
                                  }
                                  onChange={(event) =>
                                    updateDraft(
                                      id,
                                      event.target.value
                                    )
                                  }
                                  aria-label={`Stock quantity for ${product.name}`}
                                />

                                <span>
                                  {product.unit || "units"}
                                </span>

                              </div>

                            </td>

                            {/* STOCK STATUS */}
                            <td>

                              <span
                                className={`nsi-stock-status ${
                                  status === "In Stock"
                                    ? "in-stock"
                                    : status === "Low Stock"
                                    ? "low-stock"
                                    : "out-stock"
                                }`}
                              >
                                <span />
                                {status}
                              </span>

                            </td>

                            {/* PRICE */}
                            <td className="nsi-price">
                              ₹
                              {Number(
                                product.price || 0
                              ).toLocaleString("en-IN")}
                            </td>

                            {/* QUICK ADJUST */}
                            <td>

                              <div className="nsi-adjust-buttons">

                                <button
                                  type="button"
                                  onClick={() =>
                                    adjustStock(product, -1)
                                  }
                                  disabled={
                                    stock === 0 || isSaving
                                  }
                                  aria-label={`Decrease ${product.name} stock by one`}
                                >
                                  −
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    adjustStock(product, 1)
                                  }
                                  disabled={isSaving}
                                  aria-label={`Increase ${product.name} stock by one`}
                                >
                                  +
                                </button>

                              </div>

                            </td>

                            {/* SAVE */}
                            <td>

                              <button
                                type="button"
                                className="nsi-save-row"
                                onClick={() =>
                                  saveStock(product)
                                }
                                disabled={isSaving}
                              >
                                {isSaving ? "Saving..." : "Save"}
                              </button>

                            </td>

                          </tr>
                        );
                      })}

                      {/* EMPTY STATE */}
                      {filteredProducts.length === 0 && (
                        <tr>
                          <td
                            colSpan="8"
                            className="nsi-empty"
                          >
                            <span>📦</span>

                            <strong>
                              No inventory products found
                            </strong>

                            <p>
                              Add a product first, or change
                              your search filters.
                            </p>

                            <Link to="/seller/add-product">
                              ＋ Add Your First Product
                            </Link>

                          </td>
                        </tr>
                      )}
                    </>

                  )}

                </tbody>

              </table>

            </div>

            {/* TABLE FOOTER */}
            <div className="nsi-table-footer">

              <span>
                {filteredProducts.length} products displayed
              </span>

              <Link to="/seller/products">
                View Product Management →
              </Link>

            </div>

          </section>

          {/* FOOTER */}
          <footer className="nsi-footer">

            <span>
              © 2026 NearShop. All rights reserved.
            </span>

            <span>
              Local Stores ♥ Stronger Communities
            </span>

          </footer>

        </div>

      </main>

    </div>
  );
}
