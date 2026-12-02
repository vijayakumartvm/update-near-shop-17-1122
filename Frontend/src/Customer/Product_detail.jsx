
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import Common_navbar from "../components/Navbar/Common_navbar";
import { categoryData } from "../components/All_Images/Images";
import Common_Footer from "../components/Footer/Common_Footer";

import "./Product_detail.css";

export default function Product_detail() {
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);

  const { slug, id } = useParams();
  const navigate = useNavigate();

  const category = categoryData[slug];

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [productError, setProductError] = useState("");

  // Fetch product details from MongoDB
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        setProductError("");

        const response = await fetch(
          `http://localhost:5000/api/products/${id}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Product not found");
        }

        const dbProduct = data.product || data;

        // -----------------------------------------
        // 1. Get image from MongoDB
        // -----------------------------------------

        const dbImageRaw = Array.isArray(dbProduct.images)
          ? dbProduct.images[0]
          : dbProduct.images || dbProduct.image || "";

        const dbImage =
          typeof dbImageRaw === "string"
            ? dbImageRaw
            : dbImageRaw?.url || dbImageRaw?.path || "";

        const backendImage = dbImage
          ? (
            /^https?:\/\//i.test(dbImage) ||
            /^data:image\//i.test(dbImage)
          )
            ? dbImage
            : `http://localhost:5000${dbImage.startsWith("/") ? "" : "/"
            }${dbImage}`
          : "";
        // -----------------------------------------
        // 2. Search all local category images
        // -----------------------------------------

        const normalizeName = (name = "") =>
          name
            .toLowerCase()
            .replace(/fresh|organic/g, "")
            .replace(/[^a-z0-9]/g, "");

        const allLocalProducts = Object.values(categoryData || {})
          .flatMap((item) => item?.products || []);

        const localProduct = allLocalProducts.find((item) => {
          const localName = normalizeName(item.name);
          const databaseName = normalizeName(dbProduct.name);

          const exactMatch = localName === databaseName;

          // Handle Red Chili / Red Chilly name variations
          const redChilliMatch =
            /red/.test(localName) &&
            /red/.test(databaseName) &&
            /(chili|chilly)/.test(localName) &&
            /(chili|chilly)/.test(databaseName);

          return exactMatch || redChilliMatch;
        });

        // -----------------------------------------
        // 3. Select the product image
        // -----------------------------------------

        // Use local image first, MongoDB image second
        // Use MongoDB image first, then local image
        const productImage =
          backendImage || localProduct?.image || "";

        // -----------------------------------------
        // 4. Product price and details
        // -----------------------------------------

        const originalPrice = Number(
          dbProduct.originalPrice || dbProduct.price || 0
        );

        const price = Number(dbProduct.price || 0);

        // -----------------------------------------
        // 5. Save product details
        // -----------------------------------------

        setProduct({
          id: dbProduct._id || dbProduct.id,
          name: dbProduct.name || "Product",
          image: productImage,
          images: productImage ? [productImage] : [],
          price,
          oldPrice: originalPrice,
          weight: dbProduct.unit || "1 item",
          rating: Number(dbProduct.rating?.average || 0),
          reviews: Number(dbProduct.rating?.count || 0),
          description: dbProduct.description || "",
          stock: Number(dbProduct.stock || 0),
          inStock: Number(dbProduct.stock || 0) > 0,
          seller:
            dbProduct.seller?.storeName || "NearShop Seller",
          discount:
            originalPrice > price
              ? `${Math.round(
                ((originalPrice - price) / originalPrice) * 100
              )}% OFF`
              : "",
          origin: dbProduct.origin || "Local farms",
          storage:
            dbProduct.storage || "Store in a cool, dry place.",
          category:
            typeof dbProduct.category === "object"
              ? dbProduct.category?.name || slug
              : dbProduct.category || slug,
        });
      } catch (error) {
        console.error("Product details error:", error);
        setProductError(error.message);
        setProduct(null);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchProduct();
    }
  }, [id, slug]);

  // Reset when another product is opened
  useEffect(() => {
    setQuantity(1);
    setActiveImage(0);
    setZoomOpen(false);
    window.scrollTo(0, 0);
  }, [slug, id]);

  // Loading screen
  if (loading) {
    return <h2>Loading product details...</h2>;
  }

  // Product not found
  if (productError || !product) {
    return (
      <div className="product-not-found">
        <h2>{productError || "Product not found"}</h2>
        <button onClick={() => navigate("/")}>
          Back to Home
        </button>
      </div>
    );
  }

  // Product images
  const images = product.apple_views?.length
    ? product.apple_views
    : product.images?.length
      ? product.images
      : [product.image].filter(Boolean);

  const inStock = product.inStock;

  // -----------------------------------------
  // Add product to cart
  // -----------------------------------------

  const handleAddToCart = async () => {
    try {
      const token =
        localStorage.getItem("nearshopCustomerToken") ||
        localStorage.getItem("nearshop-token");

      if (!token) {
        alert("Please login as a customer before adding products to cart.");
        navigate("/customer-login");
        return;
      }

      if (!product?.id) {
        alert("Product ID is missing.");
        return;
      }

      if (quantity < 1 || quantity > product.stock) {
        alert("Please select a valid product quantity.");
        return;
      }

      setAddingToCart(true);

      const response = await fetch(
        "http://localhost:5000/api/cart/items",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            productId: product.id,
            quantity: Number(quantity),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          alert(data.message || "Please login again as a customer.");
        } else {
          alert(data.message || "Unable to add product to cart.");
        }
        return;
      }

      window.dispatchEvent(
        new Event("nearshop-cart-updated")
      );

      alert("Product added to cart successfully!");

      navigate("/Add_to_card");
    } catch (error) {
      console.error("Add to Cart Error:", error);
      alert("Unable to connect to the NearShop server. Please try again.");
    } finally {
      setAddingToCart(false);
    }
  };
  // Buy Now
  const handleBuyNow = () => {
    handleAddToCart();
  };

  return (
    <div className="pd-page">
      <Common_navbar />

      <main className="pd-main">
        {/* Breadcrumb */}
        <nav className="pd-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>

          <span>/</span>

          <Link to={`/category/${slug}`}>
            {category?.title || product.category || slug}
          </Link>

          <span>/</span>

          <span className="pd-current">
            {product.name}
          </span>
        </nav>

        <div className="pd-layout">
          {/* LEFT: Product image gallery */}

          <section className="pd-gallery">
            <div className="pd-main-image">
              {images.length > 0 ? (
                <img
                  src={images[activeImage]}
                  alt={product.name}
                />
              ) : (
                <div className="pd-image-placeholder">
                  Product image not available
                </div>
              )}

              <button
                type="button"
                className="pd-zoom"
                onClick={() => setZoomOpen(true)}
                aria-label="Zoom image"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                >
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <path d="M15.5 15.5L21 21" />
                </svg>
              </button>
            </div>

            {/* Image zoom */}

            {zoomOpen && images.length > 0 && (
              <div
                className="pd-lightbox"
                onClick={() => setZoomOpen(false)}
              >
                <img
                  src={images[activeImage]}
                  alt={product.name}
                />
              </div>
            )}

            {/* Thumbnail images */}

            <div className="pd-thumbs">
              {images.map((img, index) => (
                <button
                  type="button"
                  key={`${img}-${index}`}
                  className={`pd-thumb ${index === activeImage ? "active" : ""
                    }`}
                  onClick={() => setActiveImage(index)}
                  aria-label={`View image ${index + 1}`}
                >
                  <img src={img} alt={product.name} />
                </button>
              ))}
            </div>
          </section>

          {/* RIGHT: Product information */}

          <section className="pd-info">
            <div className="pd-card">
              <h1>{product.name}</h1>

              {/* Rating */}

              <div className="pd-rating">
                <span
                  className="pd-stars"
                  style={{
                    "--rating":
                      Math.round(product.rating * 2) / 2,
                  }}
                  aria-hidden="true"
                >
                  ★★★★★
                </span>

                <strong>
                  {Number.isFinite(Number(product.rating))
                    ? Number(product.rating).toFixed(1)
                    : "4.5"}
                </strong>

                <span>
                  ({product.reviews} reviews)
                </span>
              </div>

              {/* Price */}

              <div className="pd-price-row">
                <strong className="pd-price">
                  ₹{product.price}
                </strong>

                <del>₹{product.oldPrice}</del>

                <span className="pd-discount">
                  {product.discount}
                </span>
              </div>

              {/* Description */}

              <p className="pd-description">
                {product.description ||
                  "Fresh and delivered from shops near you."}
              </p>

              <hr />

              {/* Stock */}

              <p className={`pd-stock ${inStock ? "" : "out"}`}>
                <span className="pd-dot" />

                {inStock
                  ? "In stock, delivered fresh."
                  : "Currently out of stock."}
              </p>

              {/* Quantity and buttons */}

              <div className="pd-actions">
                <div className="pd-qty-wrap">
                  <span className="Quantity">
                    Quantity
                  </span>

                  <div className="pd-qty">
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.max(1, q - 1))
                      }
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>

                    <span>{quantity}</span>

                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) =>
                          Math.min(
                            q + 1,
                            product.stock || q + 1
                          )
                        )
                      }
                      aria-label="Increase quantity"
                      disabled={!inStock || quantity >= product.stock}
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Add to Cart */}

                <button
                  type="button"
                  className="pd-btn pd-btn-primary"
                  onClick={handleAddToCart}
                  disabled={!inStock || addingToCart}
                >
                  <svg
                    className="pd-cart-icon"
                    viewBox="0 0 24 24"
                    width="26"
                    height="26"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0020 4H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z" />
                  </svg>

                  {addingToCart ? "Adding..." : "Add to Cart"}
                </button>

                {/* Buy Now */}

                <button
                  type="button"
                  className="pd-btn pd-btn-outline"
                  onClick={handleBuyNow}
                  disabled={!inStock}
                >
                  Buy Now
                </button>
              </div>
            </div>

            {/* Product details */}

            <div className="pd-card">
              <h2>Product details</h2>

              <dl className="pd-details">
                <div>
                  <dt>Origin</dt>
                  <dd>{product.origin}</dd>
                </div>

                <div>
                  <dt>Weight</dt>
                  <dd>{product.weight}</dd>
                </div>

                <div>
                  <dt>Storage</dt>
                  <dd>{product.storage}</dd>
                </div>
              </dl>
            </div>
          </section>
        </div>
      </main>

      <Common_Footer />
    </div>
  );
}
