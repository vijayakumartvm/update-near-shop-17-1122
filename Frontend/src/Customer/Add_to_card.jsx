import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Common_navbar from "../components/Navbar/Common_navbar";
import Common_Footer from "../components/Footer/Common_Footer";
import {
  customer_card_product,
  categoryData,
} from "../components/All_Images/Images";
import "./Add_to_card.css";

const API_URL = "http://localhost:5000/api";
const BACKEND_URL = "http://localhost:5000";
const CART_KEY = "nearshop-cart";
const FREE_DELIVERY_THRESHOLD = 500;
const DELIVERY_FEE = 30;

function getCustomerToken() {
  return (
    localStorage.getItem("nearshopCustomerToken") ||
    localStorage.getItem("nearshop-token") ||
    ""
  );
}

function getImageUrl(image) {
  if (!image) return "";

  // MongoDB product images may be stored as a URL or an uploads path.
  if (typeof image === "object") {
    image = image.url || image.path || image.image || "";
  }

  if (typeof image !== "string") return "";
  if (
    image.startsWith("data:") ||
    image.startsWith("blob:") ||
    image.startsWith("http://") ||
    image.startsWith("https://")
  ) {
    return image;
  }

  return image.startsWith("/")
    ? `${BACKEND_URL}${image}`
    : `${BACKEND_URL}/${image}`;
}

function getProductImage(product) {
  const image =
    product?.image ||
    product?.img ||
    product?.src ||
    product?.thumbnail ||
    product?.images?.[0] ||
    "";

  return getImageUrl(image);
}

function getPrice(product) {
  return Math.max(0, Number(product?.price || 0));
}

function getMRP(product) {
  return Math.max(
    getPrice(product),
    Number(
      product?.oldPrice ??
      product?.originalPrice ??
      product?.old_price ??
      product?.mrp ??
      product?.price ??
      0
    )
  );
}

function getProductId(product) {
  return String(product?._id || product?.id || "");
}

function makeSlug(value = "") {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Convert the MongoDB cart response into the format used by this page.
function normalizeCartItem(cartItem) {
  const product =
    cartItem?.product && typeof cartItem.product === "object"
      ? cartItem.product
      : {};

  const productId = String(product._id || cartItem.product || "");

  return {
    // Product ID is used for product details and recommendations.
    id: productId,
    productId,

    // Cart item ID is used for PATCH and DELETE backend requests.
    cartItemId: String(cartItem._id || ""),

    name: product.name || "Grocery Product",
    price: Number(product.price || 0),
    oldPrice: Number(
      product.originalPrice ?? product.oldPrice ?? product.price ?? 0
    ),
    image: getProductImage(product),
    unit: product.unit || product.weight || "1 item",
    weight: product.weight || product.unit || "1 item",
    seller:
      product.seller?.storeName ||
      product.seller?.name ||
      "",
    categorySlug:
      product.category?.slug ||
      makeSlug(product.category?.name || ""),
    quantity: Math.max(1, Number(cartItem.quantity || 1)),
    selected: cartItem.selected !== false,
    stock: Number(product.stock ?? 999999),
  };
}

async function apiRequest(endpoint, options = {}) {
  const token = getCustomerToken();

  if (!token) {
    throw new Error("Please sign in to use your shopping cart.");
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  let data = {};

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Request failed (${response.status})`
    );
  }

  return data;
}

export default function Add_to_card() {
  const navigate = useNavigate();

  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponMessage, setCouponMessage] = useState("");

  // Keep a checkout-compatible snapshot for the existing Checkout.jsx.
  // The backend remains the source of truth for cart operations.
  const saveCheckoutSnapshot = (items) => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
      window.dispatchEvent(new Event("nearshop-cart-updated"));
    } catch (error) {
      console.error("Could not save cart snapshot:", error);
    }
  };

  // Load the real cart from MongoDB through the backend.
  const loadCart = async () => {
    try {
      setErrorMessage("");

      const data = await apiRequest("/cart");
      const backendItems = Array.isArray(data.cart?.items)
        ? data.cart.items
        : Array.isArray(data.items)
          ? data.items
          : [];

      const normalizedItems = backendItems
        .map(normalizeCartItem)
        .filter((item) => item.productId && item.cartItemId);

      setCart(normalizedItems);
      saveCheckoutSnapshot(normalizedItems);
    } catch (error) {
      console.error("Load cart error:", error);
      setErrorMessage(error.message || "Unable to load your cart.");

      if (
        error.message?.toLowerCase().includes("sign in") ||
        error.message?.includes("401") ||
        error.message?.includes("token")
      ) {
        // Keep the page visible so the user can see the error.
        setCart([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCart();
    // Load once when the cart page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update the local display after a successful backend operation.
  const refreshCart = async () => {
    await loadCart();
    window.dispatchEvent(new Event("nearshop-cart-updated"));
  };

  // Change quantity in MongoDB.
  const changeQuantity = async (item, amount) => {
    const newQuantity = Number(item.quantity || 1) + amount;

    if (newQuantity < 1) return;

    if (newQuantity > Number(item.stock ?? 999999)) {
      setErrorMessage(`Only ${item.stock} units are available.`);
      return;
    }

    try {
      setBusy(true);
      setErrorMessage("");

      await apiRequest(`/cart/items/${item.cartItemId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: newQuantity }),
      });

      await refreshCart();
    } catch (error) {
      console.error("Update quantity error:", error);
      setErrorMessage(error.message || "Unable to update quantity.");
    } finally {
      setBusy(false);
    }
  };

  // Remove one product from MongoDB.
  const removeItem = async (item) => {
    try {
      setBusy(true);
      setErrorMessage("");

      await apiRequest(`/cart/items/${item.cartItemId}`, {
        method: "DELETE",
      });

      setAppliedCoupon(null);
      setCouponMessage("");
      await refreshCart();
    } catch (error) {
      console.error("Remove cart item error:", error);
      setErrorMessage(error.message || "Unable to remove this product.");
    } finally {
      setBusy(false);
    }
  };

  // Clear the complete cart in MongoDB.
  const clearCart = async () => {
    if (!window.confirm("Are you sure you want to clear your cart?")) {
      return;
    }

    try {
      setBusy(true);
      setErrorMessage("");

      await apiRequest("/cart", {
        method: "DELETE",
      });

      setCart([]);
      saveCheckoutSnapshot([]);
      setAppliedCoupon(null);
      setCouponCode("");
      setCouponMessage("");
    } catch (error) {
      console.error("Clear cart error:", error);
      setErrorMessage(error.message || "Unable to clear your cart.");
    } finally {
      setBusy(false);
    }
  };

  // Select or deselect one item in MongoDB.
  const toggleSelected = async (item) => {
    try {
      setBusy(true);
      setErrorMessage("");

      await apiRequest(
        `/cart/items/${item.cartItemId}/selection`,
        {
          method: "PATCH",
          body: JSON.stringify({ selected: !item.selected }),
        }
      );

      await refreshCart();
    } catch (error) {
      console.error("Selection update error:", error);
      setErrorMessage(error.message || "Unable to update selection.");
    } finally {
      setBusy(false);
    }
  };

  const allSelected =
    cart.length > 0 && cart.every((item) => item.selected);

  const toggleSelectAll = async () => {
    const newSelectedValue = !allSelected;

    try {
      setBusy(true);
      setErrorMessage("");

      // The backend has a selection endpoint for each cart item.
      await Promise.all(
        cart
          .filter((item) => item.selected !== newSelectedValue)
          .map((item) =>
            apiRequest(
              `/cart/items/${item.cartItemId}/selection`,
              {
                method: "PATCH",
                body: JSON.stringify({
                  selected: newSelectedValue,
                }),
              }
            )
          )
      );

      await refreshCart();
    } catch (error) {
      console.error("Select all error:", error);
      setErrorMessage(error.message || "Unable to update cart selection.");
      await loadCart();
    } finally {
      setBusy(false);
    }
  };

  // Remove only selected products.
  const removeSelected = async () => {
    const selectedItems = cart.filter((item) => item.selected);

    if (selectedItems.length === 0) return;

    try {
      setBusy(true);
      setErrorMessage("");

      await Promise.all(
        selectedItems.map((item) =>
          apiRequest(`/cart/items/${item.cartItemId}`, {
            method: "DELETE",
          })
        )
      );

      setAppliedCoupon(null);
      setCouponMessage("");
      await refreshCart();
    } catch (error) {
      console.error("Remove selected error:", error);
      setErrorMessage(error.message || "Unable to remove selected products.");
      await loadCart();
    } finally {
      setBusy(false);
    }
  };

  // Only selected products count toward the order summary.
  const selectedCart = useMemo(
    () => cart.filter((item) => item.selected),
    [cart]
  );

  const totalItems = selectedCart.reduce(
    (sum, item) => sum + Number(item.quantity || 1),
    0
  );

  const totalMRP = selectedCart.reduce(
    (sum, item) => sum + getMRP(item) * Number(item.quantity || 1),
    0
  );

  const total = selectedCart.reduce(
    (sum, item) => sum + getPrice(item) * Number(item.quantity || 1),
    0
  );

  const productDiscount = Math.max(0, totalMRP - total);

  const deliveryFee =
    selectedCart.length === 0 || total >= FREE_DELIVERY_THRESHOLD
      ? 0
      : DELIVERY_FEE;

  const couponDiscount = appliedCoupon
    ? Math.round((total * appliedCoupon.percent) / 100)
    : 0;

  const grandTotal = Math.max(
    0,
    total - couponDiscount + deliveryFee
  );

  const amountForFreeDelivery = Math.max(
    0,
    FREE_DELIVERY_THRESHOLD - total
  );

  // Demo coupons retained from your original page.
  const applyCoupon = (event) => {
    event.preventDefault();

    const code = couponCode.trim().toUpperCase();

    if (selectedCart.length === 0) {
      setCouponMessage("Select a product before applying a coupon.");
      setAppliedCoupon(null);
      return;
    }

    const demoCoupons = {
      NEAR10: { percent: 10 },
      FRESH20: { percent: 20 },
    };

    if (!demoCoupons[code]) {
      setAppliedCoupon(null);
      setCouponMessage("Invalid code. Try NEAR10 or FRESH20.");
      return;
    }

    setAppliedCoupon({
      code,
      percent: demoCoupons[code].percent,
    });

    setCouponMessage(`${code} applied successfully.`);
  };

  // Open Product Details from a cart or recommendation image.
  const openProduct = (product) => {
    const originalId = String(
      product.productId || product.id || product._id || ""
    );

    if (!originalId) {
      console.error("Product ID is missing:", product);
      return;
    }

    const categorySlug =
      product.categorySlug ||
      makeSlug(product.category?.name || product.category || "vegetables");

    navigate(`/category/${categorySlug}/product/${originalId}`);
  };

  // Add a recommendation through the backend.
  const addSuggestedProduct = async (product) => {
    const productId = getProductId(product);

    // Backend expects a real MongoDB ObjectId.
    if (!/^[a-f\d]{24}$/i.test(productId)) {
      setErrorMessage(
        "This suggested product is not connected to a MongoDB product yet."
      );
      return;
    }

    try {
      setBusy(true);
      setErrorMessage("");

      await apiRequest("/cart/items", {
        method: "POST",
        body: JSON.stringify({
          productId,
          quantity: 1,
        }),
      });

      await refreshCart();
    } catch (error) {
      console.error("Add suggested product error:", error);
      setErrorMessage(error.message || "Unable to add this product.");
    } finally {
      setBusy(false);
    }
  };

  // Filter recommendations against products already in the cart.
  const recommendations = Array.isArray(customer_card_product)
    ? customer_card_product
      .filter(
        (product) =>
          !cart.some(
            (item) => item.productId === getProductId(product)
          )
      )
      .slice(0, 6)
    : [];

  const proceedToCheckout = () => {
    if (selectedCart.length === 0) {
      setErrorMessage("Please select at least one product to continue.");
      return;
    }

    // Checkout.jsx currently reads this localStorage key.
    // Save only selected products for its order summary.
    saveCheckoutSnapshot(selectedCart);

    navigate("/checkout");
  };

  return (
    <div className="ns-cart-page">
      <Common_navbar />

      <main className="ns-cart-main">
        <div className="ns-cart-heading">
          <h1>
            <span className="ns-cart-heading-icon" aria-hidden="true">
              🛒
            </span>
            My Cart{" "}
            <span className="ns-cart-item-count">
              ({totalItems} items)
            </span>
          </h1>
        </div>

        {loading ? (
          <section className="ns-cart-empty">
            <h2>Loading your cart...</h2>
            <p>Please wait while we load your products.</p>
          </section>
        ) : errorMessage && cart.length === 0 ? (
          <section className="ns-cart-empty">
            <div className="ns-cart-empty-icon" aria-hidden="true">
              🛒
            </div>
            <h2>Unable to load your cart</h2>
            <p>{errorMessage}</p>
            <button
              type="button"
              className="ns-cart-empty-button"
              onClick={loadCart}
            >
              Try Again
            </button>
            <button
              type="button"
              className="ns-cart-empty-button"
             onClick={() => navigate("/customer/login")}
            >
              Sign In
            </button>
          </section>
        ) : cart.length === 0 ? (
          <section className="ns-cart-empty">
            <div className="ns-cart-empty-icon" aria-hidden="true">
              🛒
            </div>

            <h2>Your cart is empty</h2>

            <p>
              Discover fresh groceries from local stores
              and add your favourites to your basket.
            </p>

            <Link to="/customer" className="ns-cart-empty-button">
              ← Continue Shopping
            </Link>
          </section>
        ) : (
          <>
            {errorMessage && (
              <p className="ns-cart-coupon-message" role="alert">
                {errorMessage}
              </p>
            )}

            <div className="ns-cart-layout">
              {/* LEFT SIDE: CART ITEMS */}
              <section className="ns-cart-items">
                <div className="ns-cart-items-header">
                  <div className="ns-cart-items-title">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      disabled={busy}
                      aria-label="Select all cart products"
                    />

                    <h2>My Cart ({totalItems} items)</h2>
                  </div>

                  <button
                    type="button"
                    onClick={clearCart}
                    className="ns-cart-clear-link"
                    disabled={busy}
                  >
                    <span aria-hidden="true">♲</span>
                    Clear Cart
                  </button>
                </div>

                {cart.map((item) => {
                  const quantity = Math.max(
                    1,
                    Number(item.quantity || 1)
                  );

                  const price = getPrice(item);
                  const oldPrice = getMRP(item);
                  const image = getProductImage(item);
                  const lineTotal = price * quantity;

                  return (
                    <article
                      className="ns-cart-item"
                      key={item.cartItemId}
                    >
                      <input
                        className="ns-cart-select"
                        type="checkbox"
                        checked={item.selected}
                        disabled={busy}
                        onChange={() => toggleSelected(item)}
                        aria-label={`Select ${item.name}`}
                      />

                      <button
                        type="button"
                        className="ns-cart-image"
                        onClick={() => openProduct(item)}
                        aria-label={`View ${item.name} details`}
                      >
                        {image ? (
                          <img
                            src={image}
                            alt={item.name || "Grocery product"}
                          />
                        ) : (
                          <span>No image available</span>
                        )}
                      </button>

                      <div className="ns-cart-product-info">
                        <button
                          type="button"
                          className="ns-cart-product-name"
                          onClick={() => openProduct(item)}
                        >
                          {item.name || "Grocery Product"}
                        </button>

                        <p className="ns-cart-unit">
                          {item.weight || item.unit || "1 item"}
                        </p>

                        {item.seller && (
                          <p className="ns-cart-seller">
                            Sold by {item.seller}
                          </p>
                        )}

                        <div className="ns-cart-price-line">
                          {oldPrice > price && (
                            <>
                              <span className="ns-cart-discount">
                                {Math.round(
                                  ((oldPrice - price) / oldPrice) * 100
                                )}
                                % OFF
                              </span>
                              <del>₹{oldPrice.toFixed(0)}</del>
                            </>
                          )}

                          <strong>₹{price.toFixed(0)}</strong>
                        </div>
                      </div>

                      <div className="ns-cart-quantity">
                        <button
                          type="button"
                          disabled={busy || quantity <= 1}
                          onClick={() => changeQuantity(item, -1)}
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          −
                        </button>

                        <span>{quantity}</span>

                        <button
                          type="button"
                          disabled={busy || quantity >= item.stock}
                          onClick={() => changeQuantity(item, 1)}
                          aria-label={`Increase ${item.name} quantity`}
                        >
                          +
                        </button>
                      </div>

                      <strong className="ns-cart-line-total">
                        ₹{lineTotal.toFixed(0)}
                      </strong>

                      <button
                        type="button"
                        className="ns-cart-remove-icon"
                        onClick={() => removeItem(item)}
                        disabled={busy}
                        aria-label={`Remove ${item.name}`}
                        title="Remove product"
                      >
                        ♲
                      </button>
                    </article>
                  );
                })}

                <div className="ns-cart-bottom-actions">
                  <Link to="/customer" className="ns-cart-continue">
                    <span aria-hidden="true">←</span>
                    Continue Shopping
                  </Link>

                  <button
                    type="button"
                    className="ns-cart-remove-all"
                    disabled={busy || !cart.some((item) => item.selected)}
                    onClick={removeSelected}
                  >
                    <span aria-hidden="true">♲</span>
                    Remove Selected
                  </button>
                </div>
              </section>

              {/* RIGHT SIDE: ORDER SUMMARY */}
              <aside className="ns-cart-summary">
                <h2>Order Summary</h2>

                <div className="ns-cart-total-row">
                  <span>Total Items ({totalItems})</span>
                  <strong>₹{total.toFixed(0)}</strong>
                </div>

                <div className="ns-cart-total-row">
                  <span>Total MRP</span>
                  <del>₹{totalMRP.toFixed(0)}</del>
                </div>

                <div className="ns-cart-total-row ns-cart-savings-row">
                  <span>Product Discount</span>
                  <strong>− ₹{productDiscount.toFixed(0)}</strong>
                </div>

                <hr />

                <div className="ns-cart-total-row">
                  <span>Subtotal</span>
                  <strong>₹{total.toFixed(0)}</strong>
                </div>

                <div className="ns-cart-total-row">
                  <span>Delivery Fee</span>
                  <strong>
                    {deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}
                  </strong>
                </div>

                <form
                  className="ns-cart-coupon"
                  onSubmit={applyCoupon}
                >
                  <label htmlFor="ns-cart-coupon">
                    <span aria-hidden="true">％</span>
                    Have a coupon code?
                  </label>

                  <div className="ns-cart-coupon-input">
                    <input
                      id="ns-cart-coupon"
                      type="text"
                      placeholder="Enter coupon code"
                      value={couponCode}
                      onChange={(event) => {
                        setCouponCode(event.target.value);
                        setCouponMessage("");
                      }}
                    />

                    <button type="submit">Apply</button>
                  </div>

                  {couponMessage && (
                    <p className="ns-cart-coupon-message" role="status">
                      {couponMessage}
                    </p>
                  )}

                  {appliedCoupon && (
                    <button
                      type="button"
                      className="ns-cart-remove-coupon"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponCode("");
                        setCouponMessage("Coupon removed.");
                      }}
                    >
                      Remove coupon
                    </button>
                  )}
                </form>

                <div className="ns-cart-free-delivery">
                  <span aria-hidden="true">🚚</span>

                  <div>
                    {amountForFreeDelivery > 0 ? (
                      <>
                        <strong>
                          Add ₹{amountForFreeDelivery.toFixed(0)} more
                          for FREE delivery
                        </strong>

                        <div className="ns-cart-delivery-progress">
                          <span
                            style={{
                              width: `${Math.min(
                                100,
                                (total / FREE_DELIVERY_THRESHOLD) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <strong>
                        You qualify for FREE delivery!
                      </strong>
                    )}
                  </div>
                </div>

                <hr />

                {appliedCoupon && (
                  <div className="ns-cart-total-row ns-cart-savings-row">
                    <span>Coupon ({appliedCoupon.code})</span>
                    <strong>− ₹{couponDiscount.toFixed(0)}</strong>
                  </div>
                )}

                <div className="ns-cart-grand-total">
                  <strong>Grand Total</strong>
                  <strong>₹{grandTotal.toFixed(0)}</strong>
                </div>

                <button
                  type="button"
                  className="ns-cart-checkout"
                  disabled={busy || selectedCart.length === 0}
                  onClick={proceedToCheckout}
                >
                  Proceed to Checkout
                  <span aria-hidden="true">→</span>
                </button>

                <Link
                  to="/customer"
                  className="ns-cart-summary-continue"
                >
                  Continue Shopping
                </Link>
              </aside>
            </div>
          </>
        )}

        {/* RECOMMENDED PRODUCTS */}
        {recommendations.length > 0 && (
          <section className="ns-cart-recommendations">
            <div className="ns-cart-recommendations-heading">
              <h2>You may also like</h2>

              <Link to="/customer">
                View All <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div className="ns-cart-suggestion-grid">
              {recommendations.map((product, index) => {
                const productId = getProductId(product);
                const image = getProductImage(product);
                const price = getPrice(product);
                const oldPrice = getMRP(product);

                return (
                  <article
                    className="ns-cart-suggestion-card"
                    key={productId || index}
                  >
                    <button
                      type="button"
                      className="ns-cart-suggestion-image"
                      onClick={() => openProduct(product)}
                      aria-label={`View ${product.name} details`}
                    >
                      {image ? (
                        <img
                          src={image}
                          alt={product.name || "Grocery product"}
                          loading="lazy"
                          onError={(event) => {
                            console.error("Recommendation image failed:", image);
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <span>Image not available</span>
                      )}
                    </button>

                    <div className="ns-cart-suggestion-info">
                      <button
                        type="button"
                        className="ns-cart-suggestion-name"
                        onClick={() => openProduct(product)}
                      >
                        {product.name}
                      </button>

                      <span>
                        {product.weight || product.unit || "1 kg"}
                      </span>

                      <div className="ns-cart-suggestion-price">
                        <strong>₹{price.toFixed(0)}</strong>

                        {oldPrice > price && (
                          <del>₹{oldPrice.toFixed(0)}</del>
                        )}
                      </div>

                      <button
                        type="button"
                        className="ns-cart-suggestion-add"
                        disabled={busy}
                        onClick={() => addSuggestedProduct(product)}
                      >
                        + Add
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <Common_Footer />
    </div>
  );
}