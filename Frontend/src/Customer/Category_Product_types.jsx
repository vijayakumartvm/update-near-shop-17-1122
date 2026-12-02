import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import Common_navbar from '../components/Navbar/Common_navbar'
import { categoryData } from "../components/All_Images/Images";
import "./Categoty_Product_types.css";
import Common_Footer from "../components/Footer/Common_Footer";


export default function Product_types() {
  const { slug } = useParams();

  const categorySlugMap = {
    vegetables: "vegetables",
    fruits: "fruits",
    dairy: "dairy",
    bakery: "bakery",
    "rice-and-grains": "rice",
    "pulses-and-lentils": "pantry",
    "cooking-oils": "pantry",
    "spices-and-masalas": "spices",
    "snacks-and-namkeen": "pantry",
    beverages: "beverages",
    "frozen-foods": "frozen",
    "sweets-and-chocolates": "desserts",
  };
  const category = categoryData[categorySlugMap[slug] || slug];
  const [activeType, setActiveType] = useState("All");
  const [maxPrice, setMaxPrice] = useState(500);
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState("recommended");
  const [cartCount, setCartCount] = useState(0);
  const [dbProducts, setDbProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productError, setProductError] = useState("");
  const navigate = useNavigate();
  const WISHLIST_KEY = "nearshop-wishlist";

  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(WISHLIST_KEY) || "[]");
    } catch {
      return [];
    }
  });


  const toggleWishlist = (product) => {
    const wishlistId = `${slug}-${product.id}`;

    try {
      const saved = JSON.parse(
        localStorage.getItem(WISHLIST_KEY) || "[]"
      );

      const wishlist = Array.isArray(saved) ? saved : [];

      const alreadySaved = wishlist.some(
        (item) => String(item.id) === wishlistId
      );

      const updatedWishlist = alreadySaved
        ? wishlist.filter(
          (item) => String(item.id) !== wishlistId
        )
        : [
          ...wishlist,
          {
            ...product,
            id: wishlistId,
            productId: product.id,
            category: slug,
            wishlistId,
          },
        ];

      localStorage.setItem(
        WISHLIST_KEY,
        JSON.stringify(updatedWishlist)
      );

      setFavorites(updatedWishlist);

      window.dispatchEvent(
        new Event("nearshop-wishlist-updated")
      );
    } catch (error) {
      console.error("Unable to update wishlist:", error);
    }
  };


  const handleAddToCart = (product) => {
    const CART_KEY = "nearshop-cart";

    try {
      const savedCart = JSON.parse(
        localStorage.getItem(CART_KEY) || "[]"
      );

      const cart = Array.isArray(savedCart) ? savedCart : [];

      const cartProduct = {
        id: `${slug}-${product.id}`,
        productId: product.id,
        category: slug,
        name: product.name,
        unit: product.weight || "1 item",
        seller: product.seller || "NearShop Seller",
        price: Number(product.price) || 0,
        mrp: Number(product.oldPrice ?? product.price) || 0,
        image: product.image,
        quantity: 1,
      };

      const existing = cart.find(
        (item) => String(item.id) === String(cartProduct.id)
      );

      const updatedCart = existing
        ? cart.map((item) =>
          String(item.id) === String(cartProduct.id)
            ? {
              ...item,
              quantity: Number(item.quantity || 1) + 1,
            }
            : item
        )
        : [...cart, cartProduct];

      localStorage.setItem(CART_KEY, JSON.stringify(updatedCart));

      navigate("/Add_to_card");
    } catch (error) {
      console.error("Unable to add product to cart:", error);
    }
  };


  useEffect(() => {
    setActiveType("All");
    setMaxPrice(500);
    setMinRating(0);
    setSortBy("recommended");
  }, [slug]);

  // Fetch products from MongoDB
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoadingProducts(true);
        setProductError("");

        const response = await fetch(
          "http://localhost:5000/api/products?limit=50"
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to load products");
        }

        setDbProducts(data.products || []);
      } catch (error) {
        console.error("MongoDB products error:", error);
        setProductError(error.message);
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchProducts();
  }, []);


  const visibleProducts = useMemo(() => {
    if (!category) return [];

    // Convert names into a common format for matching
    const normalizeName = (value = "") =>
      value
        .toLowerCase()
        .replace(/fresh|organic/g, "")
        .replace(/[^a-z0-9]/g, "");

    // Get products belonging to the selected category
    const categoryProducts = dbProducts.filter((product) => {
      const dbCategory = product.category;

      const dbSlug =
        typeof dbCategory === "object"
          ? dbCategory?.slug || ""
          : "";

      const dbCategoryName =
        typeof dbCategory === "object"
          ? dbCategory?.name || ""
          : typeof dbCategory === "string"
            ? dbCategory
            : "";
      const normalizedDbCategory = normalizeName(dbCategoryName);
      const normalizedPageCategory = normalizeName(category.title);
      const normalizedSlug = normalizeName(slug);

      return (
        normalizedDbCategory === normalizedPageCategory ||
        normalizedDbCategory === normalizedSlug ||
        normalizedDbCategory.includes(normalizedPageCategory) ||
        normalizeName(dbSlug) === normalizedSlug
      );
    });

    // Match each MongoDB product with its local image
    const mappedProducts = categoryProducts.map((product) => {

      const localProduct = category.products.find((item) => {
        const localName = normalizeName(item.name);
        const dbName = normalizeName(product.name);

        return (
          localName === dbName ||
          localName.includes(dbName) ||
          dbName.includes(localName)
        );
      });

      const matchedType = category.types.find((type) => {
        const normalizeType = (value = "") =>
          normalizeName(value)
            .replace(/ies$/, "y")
            .replace(/s$/, "");

        return (
          normalizeType(type) === normalizeType(product.name)
        );
      });


      return {
        id: product._id,
        name: product.name,
        type: matchedType || localProduct?.type || "Other",

        image: product.images?.[0]
          ? (
            product.images[0].startsWith("data:image/") ||
            product.images[0].startsWith("http://") ||
            product.images[0].startsWith("https://")
          )
            ? product.images[0]
            : `http://localhost:5000${product.images[0].startsWith("/")
              ? ""
              : "/"
            }${product.images[0]}`
          : localProduct?.image || "",

        price: Number(product.price) || 0,
        oldPrice: Number(product.originalPrice || product.price),
        rating: Number(product.rating?.average || 0),
        reviews: Number(product.rating?.count || 0),
        weight: product.unit || "1 item",
        discount:
          product.originalPrice > product.price
            ? `${Math.round(
              ((product.originalPrice - product.price) /
                product.originalPrice) * 100
            )}% OFF`
            : "",
        seller: product.seller?.storeName || "NearShop Seller",
        stock: product.stock,
      };
    });

    // Apply existing filters
    const filtered = mappedProducts.filter(
      (product) =>
        (activeType === "All" || product.type === activeType) &&
        product.price <= maxPrice &&
        product.rating >= minRating
    );

    // Apply existing sorting
    if (sortBy === "price-low") {
      filtered.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price-high") {
      filtered.sort((a, b) => b.price - a.price);
    } else if (sortBy === "rating") {
      filtered.sort((a, b) => b.rating - a.rating);
    }

    return filtered;
  }, [dbProducts, category, slug, activeType, maxPrice, minRating, sortBy]);

  if (!category) {
    return (
      <div className="fruit-page">
        <Common_navbar />
        <main className="fruit-page-main">
          <p className="fruit-empty">Category not found.</p>
          <Link to="/customer">Back to home</Link>
        </main>
      </div>
    );
  }

  const typeOptions = ["All", ...category.types];

  return (
    <div className="fruit-page">
      <Common_navbar />

      <main className="fruit-page-main">
        <nav className="fruit-breadcrumb" aria-label="Breadcrumb">
          <Link to="/Category_product" className="fruit-breadcrumb__link">
            <span className="back_arrow" aria-hidden="true">←</span>
            <span className="back-text">View All </span>
          </Link>

          <span className="fruit-breadcrumb__separator" aria-hidden="true"> / </span>
          <span className="fruit-breadcrumb__current" aria-current="page">
            {category.title}
          </span>
        </nav>

        <header className="fruit-heading">
          <div className="fruit-heading__copy">
            <h1>{category.title}</h1>
            <p>{category.subtitle}</p>
          </div>

          <div className="fruit-promo">
            <div className="fruit-promo__copy">
              <span>FRESH DEALS</span>
              <strong>Save up to 20% this week</strong>
            </div>

            {category.products[0]?.bar_img && (
              <img
                src={category.products[0].bar_img}
                alt=""
                className="fruit-promo__image"
              />
            )}
          </div>
        </header>

        <div className="fruit-layout">
          <aside className="fruit-filters">
            <h2>Filter products</h2>

            <fieldset>
              <legend>Type</legend>
              {typeOptions.map((type) => (
                <label className="fruit-filter-option" key={type}>
                  <input
                    type="radio"
                    name="product-type"
                    checked={activeType === type}
                    onChange={() => setActiveType(type)}
                  />
                  <span>{type}</span>
                </label>
              ))}
            </fieldset>

            <fieldset>
              <legend>Maximum price: ₹{maxPrice}</legend>
              <input
                className="fruit-price-slider"
                type="range"
                min="50"
                max="500"
                step="10"
                value={maxPrice}
                onChange={(event) => setMaxPrice(Number(event.target.value))}
                aria-label="Maximum price"
              />
            </fieldset>

            <fieldset>
              <legend>Minimum rating</legend>
              {[0, 4, 4.5].map((rating) => (
                <label className="fruit-filter-option" key={rating}>
                  <input
                    type="radio"
                    name="product-rating"
                    checked={minRating === rating}
                    onChange={() => setMinRating(rating)}
                  />
                  <span>{rating === 0 ? "All ratings" : `${rating}+ stars`}</span>
                </label>
              ))}
            </fieldset>
          </aside>

          <section className="fruit-results" id="products">
            <div className="fruit-results-heading">
              <div>
                <h2>Popular in {category.title}</h2>
                <p>{visibleProducts.length} products available</p>
              </div>

              <label className="fruit-sort">
                <span>Sort:</span>
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                >
                  <option value="recommended">Recommended</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                  <option value="rating">Top rated</option>
                </select>
              </label>
            </div>

            {visibleProducts.length > 0 ? (

              <div className="fruit-product-grid">
                {visibleProducts.map((product) => (
                  <article className="fruit-product-card" key={product.id}>


                    <div className="fruit-product-image-wrap">
                      <Link
                        to={`/category/${slug}/product/${product.id}`}
                        className="fruit-product-image"
                        aria-label={`View ${product.name} details`}
                      >
                        <span className="fruit-discount">
                          {product.discount}
                        </span>

                        <img
                          src={product.image}
                          alt={product.name}
                          loading="lazy"
                        />
                      </Link>

                      <button
                        type="button"
                        className={`fruit-wishlist-heart ${favorites.some(
                          (item) =>
                            String(item.id) === `${slug}-${product.id}`
                        )
                          ? "is-favorite"
                          : ""
                          }`}
                        onClick={() => toggleWishlist(product)}
                        aria-label={`Add ${product.name} to wishlist`}
                      >
                        {favorites.some(
                          (item) =>
                            String(item.id) === `${slug}-${product.id}`
                        )
                          ? "♥"
                          : "♡"}
                      </button>
                    </div>






                    <div className="fruit-product-info">
                      <span className="fruit-product-type">{product.type}</span>
                      <h3>{product.name}</h3>
                      <p className="fruit-rating">
                        <span aria-hidden="true">★</span> {product.rating} ({product.reviews})
                      </p>
                      <p className="fruit-weight">{product.weight}</p>

                      <div className="fruit-price-row">
                        <strong>₹{product.price}</strong>
                        <del>₹{product.oldPrice}</del>
                      </div>

                      <button
                        className="fruit-add-button"
                        type="button"
                        onClick={() => handleAddToCart(product)}
                      >
                        Add to Cart
                      </button>

                    </div>
                  </article>

                ))}
              </div>
            ) : (
              <p className="fruit-empty">No products match these filters.</p>
            )}
          </section>
        </div>
      </main>

      {/* <div className="fruit-cart-count" role="status">
        Cart: {cartCount}
      </div> */}

      <Common_Footer />

    </div>
  );

}









