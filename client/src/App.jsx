import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, Route, Routes, useNavigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import { useCart } from "./context/CartContext.jsx";
import { useCompare } from "./context/CompareContext.jsx";
import { useWishlist } from "./context/WishlistContext.jsx";
import { useTheme } from "./context/ThemeContext.jsx";
import Chatbot from "./components/Chatbot.jsx";
import ProductDetailsPage from "./components/ProductDetailsPage.jsx";
import PwaManager from "./components/PwaManager.jsx";
import { authApi, couponsApi, orderApi, paymentApi, productsApi, recommendationsApi, reviewsApi } from "./services/api";
import { loadRazorpay } from "./services/razorpay.js";

// Route-based code splitting keeps secondary and admin chunks off the initial storefront payload.
// ProductDetailsPage stays eagerly loaded to avoid a lazy-chunk waterfall on mobile LCP.
const ComparePage = lazy(() => import("./components/ComparePage.jsx"));
const AdminOrders = lazy(() => import("./components/AdminOrders.jsx"));
const AdminAnalyticsPage = lazy(() => import("./components/AdminAnalyticsPage.jsx"));
const AdminCatalogPage = lazy(() => import("./components/AdminCatalogPage.jsx"));
const AdminCouponsPage = lazy(() => import("./components/AdminCouponsPage.jsx"));
const AdminNotificationsPage = lazy(() => import("./components/AdminNotificationsPage.jsx"));
const AdminReviewsPage = lazy(() => import("./components/AdminReviewsPage.jsx"));
const OrderDetailsPage = lazy(() => import("./components/OrderDetailsPage.jsx"));
const ForgotPasswordPage = lazy(() =>
  import("./components/PasswordResetPages.jsx").then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import("./components/PasswordResetPages.jsx").then((m) => ({ default: m.ResetPasswordPage }))
);

const demoFallbackProducts = [
  { id: "demo-1", name: "Cloud Knit Sneakers", category: "Footwear", price: 2499, stock: 12, tone: "violet" },
  { id: "demo-2", name: "Everyday Canvas Tote", category: "Accessories", price: 1299, stock: 24, tone: "sunset" },
  { id: "demo-3", name: "Minimal Desk Lamp", category: "Home", price: 1899, stock: 8, tone: "ocean" }
];

function CompareTray() {
  const { items, notice, remove, clear } = useCompare();
  if (!items.length && !notice) return null;
  return (
    <aside className="compare-tray" aria-label="Product comparison tray">
      <div className="compare-tray-items">
        <strong>Compare ({items.length}/4):</strong>
        {items.map((item) => (
          <span className="match-chip" key={item.id}>
            {item.name}
            <button onClick={() => remove(item.id)} aria-label={`Remove ${item.name}`}>×</button>
          </span>
        ))}
        {notice && <span className="form-error-inline">{notice}</span>}
      </div>
      <div className="compare-tray-actions">
        {items.length >= 2 && (
          <Link className="button compare-go" to="/compare">
            Compare now <span>→</span>
          </Link>
        )}
        <button className="text-button" onClick={clear}>Clear</button>
      </div>
    </aside>
  );
}

function Layout({ children }) {
  const { count } = useCart();
  const { session } = useAuth();
  const { dark, toggle } = useTheme();
  return (
    <>
      <header className="topbar">
        <Link className="brand" to="/">
          shopwise<span>+</span>
        </Link>
        <nav>
          <Link to="/">Discover</Link>
          <Link to="/products">Products</Link>
          <Link to="/compare">Compare</Link>
          <Link to="/wishlist">Wishlist</Link>
          <Link to="/cart">
            Cart <b className="cart-badge">{count}</b>
          </Link>
          {session?.user?.role === "admin" && <Link to="/admin/analytics">Admin</Link>}
        </nav>
        <button className="theme-toggle" onClick={toggle} aria-label="Toggle theme">
          {dark ? "☼" : "☾"}
        </button>
        <Link className="avatar" aria-label="Account" to="/account">
          {session?.user?.name?.[0]?.toUpperCase() || "A"}
        </Link>
      </header>
      {children}
      <PwaManager />
      <CompareTray />
      <Chatbot />
      <footer>Thoughtful products, smarter shopping.</footer>
    </>
  );
}

function getProductTone(product) {
  if (product?.tone) return product.tone;
  const cat = (product?.category || "").toLowerCase();
  if (cat.includes("foot") || cat.includes("shoe") || cat.includes("elec") || cat.includes("audio")) return "violet";
  if (cat.includes("access") || cat.includes("bag") || cat.includes("tote") || cat.includes("sleeve")) return "sunset";
  return "ocean";
}

function ProductCard({ product, reason }) {
  const { add } = useCart();
  const { toggle, has } = useWishlist();
  const { toggle: toggleCompare, has: isComparing } = useCompare();
  const outOfStock = Number.isFinite(product.stock) && product.stock < 1;
  const displayReason = reason || product.reason || product.matchReasons?.[0] || "";
  return (
    <article className="product-tile">
      <div className="product-media">
        <Link to={`/products/${product.id}`} className={`product-image ${getProductTone(product)}`}>
          <span>{product.category}</span>
          <div>{product.name.split(" ").slice(0, 2).join(" ")}</div>
        </Link>
        <button
          type="button"
          className="heart"
          onClick={() => toggle(product)}
          aria-label={has(product.id) ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={has(product.id)}
        >
          {has(product.id) ? "♥" : "♡"}
        </button>
      </div>
      <div className="product-meta">
        <div>
          <Link to={`/products/${product.id}`}>
            <h3>{product.name}</h3>
          </Link>
          <p>{outOfStock ? "Out of stock" : product.category}</p>
          {product.ratingCount > 0 && (
            <p className="rec-reason">★ {Number(product.ratingAverage).toFixed(1)} ({product.ratingCount})</p>
          )}
          {displayReason && <p className="rec-reason">{displayReason}</p>}
          <button
            type="button"
            className={`compare-toggle ${isComparing(product.id) ? "active" : ""}`}
            onClick={() => toggleCompare(product)}
          >
            {isComparing(product.id) ? "✓ Comparing" : "+ Compare"}
          </button>
        </div>
        <div className="product-price">
          <strong>₹{product.price.toLocaleString("en-IN")}</strong>
          <button onClick={() => add(product)} disabled={outOfStock}>
            {outOfStock ? "Sold out" : "Add"}
          </button>
        </div>
      </div>
    </article>
  );
}

function useProducts() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    productsApi
      .list()
      .then((result) => {
        setItems(result);
        setError("");
      })
      .catch((err) => {
        setItems(demoFallbackProducts);
        setError(err.message || "Unable to load live catalog; showing demo items.");
      })
      .finally(() => setLoading(false));
  }, []);
  return { items, loading, error };
}

function readLocalRecentIds() {
  try {
    const raw = localStorage.getItem("shopwise-recent");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function ProductSkeletonGrid({ count = 6 }) {
  return (
    <section className="product-grid" aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }, (_, idx) => (
        <article className="product-tile skeleton-tile" key={idx} aria-hidden="true">
          <div className="product-image skeleton-block" />
          <div className="product-meta">
            <div className="skeleton-lines">
              <div className="skeleton-line wide" />
              <div className="skeleton-line short" />
            </div>
            <div className="skeleton-line price" />
          </div>
        </article>
      ))}
    </section>
  );
}

function Home() {
  const { items, loading, error } = useProducts();
  const { session } = useAuth();
  const [recs, setRecs] = useState(null);

  useEffect(() => {
    const recentIds = readLocalRecentIds();
    recommendationsApi
      .get(session?.token, recentIds)
      .then(setRecs)
      .catch(() => {});
  }, [session?.token]);

  async function clearHistory() {
    localStorage.removeItem("shopwise-recent");
    if (session?.token) {
      await recommendationsApi.clearRecent(session.token).catch(() => {});
    }
    setRecs((current) => (current ? { ...current, recentlyViewed: [] } : current));
  }

  return (
    <main>
      <section className="hero">
        <div>
          <p className="eyebrow">A better way to browse</p>
          <h1>
            Find things you’ll <em>love</em> to live with.
          </h1>
          <p className="hero-copy">
            Curated essentials, natural-language search, side-by-side comparisons, and an AI shopping companion grounded in our live catalog.
          </p>
          <div className="admin-links">
            <Link className="button" to="/products">
              Explore collection <span>→</span>
            </Link>
            <Link className="text-button" to="/compare">
              Compare items →
            </Link>
          </div>
        </div>
        <div className="hero-art">
          <div className="orb orb-one" />
          <div className="orb orb-two" />
          <div className="product-card">
            <span>NEW ARRIVAL</span>
            <strong>
              Soft forms.
              <br />
              Smart choices.
            </strong>
            <small>01 / 03</small>
          </div>
        </div>
      </section>
      <section className="section-head">
        <div>
          <p className="eyebrow">Handpicked for you</p>
          <h2>Start with something good.</h2>
        </div>
        <Link to="/products">See all →</Link>
      </section>
      {error && <p className="lede">{error}</p>}
      {loading ? (
        <ProductSkeletonGrid count={6} />
      ) : (
        <section className="product-grid">
          {items.slice(0, 6).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </section>
      )}

      {recs?.recommendedForYou?.length > 0 && recs.strategy !== "empty" && (
        <section className="rec-section">
          <div className="section-head">
            <div>
              <p className="eyebrow">
                {recs.strategy === "cold-start" ? "Popular picks" : "Tailored for you"}
              </p>
              <h2>
                {recs.strategy === "cold-start" ? "Popular products." : "Recommended for you."}
              </h2>
            </div>
            <Link to="/products">Explore all →</Link>
          </div>
          <div className="product-grid">
            {recs.recommendedForYou.slice(0, 3).map((product) => (
              <ProductCard key={`rec-${product.id}`} product={product} />
            ))}
          </div>
        </section>
      )}

      {recs?.recentlyViewed?.length > 0 && (
        <section className="rec-section">
          <div className="section-head">
            <div>
              <p className="eyebrow">Pick up where you left off</p>
              <h2>Recently viewed.</h2>
            </div>
            <button className="text-button" onClick={clearHistory}>
              Clear history
            </button>
          </div>
          <div className="product-grid">
            {recs.recentlyViewed.slice(0, 3).map((product) => (
              <ProductCard key={`recent-${product.id}`} product={product} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function Products() {
  const { items, loading, error } = useProducts();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sortBy, setSortBy] = useState("featured");
  const [smartResult, setSmartResult] = useState(null);
  const [searching, setSearching] = useState(false);

  const categories = ["All", ...new Set(items.map((item) => item.category))];

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSmartResult(null);
      setSearching(false);
      return;
    }
    const timer = setTimeout(() => {
      setSearching(true);
      productsApi
        .search({ q: trimmed, category })
        .then(setSmartResult)
        .catch(() => setSmartResult(null))
        .finally(() => setSearching(false));
    }, 220);
    return () => clearTimeout(timer);
  }, [query, category]);

  const filtered = useMemo(() => {
    const base = smartResult
      ? smartResult.results
      : items.filter((item) => category === "All" || item.category === category);
    if (sortBy === "price-asc") return [...base].sort((a, b) => a.price - b.price);
    if (sortBy === "price-desc") return [...base].sort((a, b) => b.price - a.price);
    if (sortBy === "name") return [...base].sort((a, b) => a.name.localeCompare(b.name));
    return base;
  }, [items, smartResult, category, sortBy]);

  return (
    <main className="page">
      <p className="eyebrow">The collection</p>
      <h1>Products</h1>
      <p className="lede">
        Try natural-language queries like “best headphones for studying under ₹2,000” or “affordable college gifts”.
      </p>
      {error && <p className="form-error">{error}</p>}
      <div className="catalog-tools">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search naturally (e.g. gifts under ₹1,500)…"
          aria-label="Search products"
        />
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Filter by category"
        >
          {categories.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value)}
          aria-label="Sort products"
        >
          <option value="featured">Relevance / Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="name">Name: A to Z</option>
        </select>
      </div>

      {smartResult && (
        <div className="search-meta">
          <span className="match-chip">Mode: {smartResult.mode}</span>
          {smartResult.interpreted?.category && (
            <span className="match-chip">Category: {smartResult.interpreted.category}</span>
          )}
          {smartResult.interpreted?.maxPrice !== null && (
            <span className="match-chip">Max ₹{smartResult.interpreted.maxPrice.toLocaleString("en-IN")}</span>
          )}
          {smartResult.interpreted?.minPrice !== null && (
            <span className="match-chip">Min ₹{smartResult.interpreted.minPrice.toLocaleString("en-IN")}</span>
          )}
          {smartResult.interpreted?.budgetIntent && (
            <span className="match-chip">Intent: {smartResult.interpreted.budgetIntent}</span>
          )}
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setQuery("");
              setCategory("All");
              setSortBy("featured");
            }}
          >
            Reset
          </button>
        </div>
      )}

      <h2 className="sr-only">Product catalog</h2>
      {loading || searching ? (
        <ProductSkeletonGrid count={6} />
      ) : filtered.length ? (
        <section className="product-grid">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </section>
      ) : (
        <div className="empty">
          <p className="lede">No exact matches found for “{query}”.</p>
          {smartResult?.suggestions?.length > 0 && (
            <>
              <p className="eyebrow">You might consider</p>
              <div className="admin-links">
                {smartResult.suggestions.map((s) => (
                  <Link className="text-button" to={`/products/${s.id}`} key={s.id}>
                    {s.name} (₹{s.price.toLocaleString("en-IN")}) →
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}

function Cart() {
  const { items, cartError, updateQuantity, remove, clear } = useCart();
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return (
    <main className="page">
      {!items.length ? (
        <div className="empty">
          <p className="eyebrow">Your selections</p>
          <h1>Your cart is quiet.</h1>
          <p>Add something you love and it will appear here.</p>
          <Link className="button" to="/products">
            Browse products <span>→</span>
          </Link>
        </div>
      ) : (
        <>
          <p className="eyebrow">Your selections</p>
          <h1>Your cart.</h1>
          {cartError && <p className="form-error">{cartError}</p>}
          <div className="cart-list">
            {items.map((item) => (
              <div className="cart-row" key={item.id}>
                <span>{item.name}</span>
                <span className="quantity">
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    aria-label={`Decrease quantity for ${item.name}`}
                  >
                    -
                  </button>
                  {item.quantity}
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    aria-label={`Increase quantity for ${item.name}`}
                  >
                    +
                  </button>
                </span>
                <strong>₹{(item.price * item.quantity).toLocaleString("en-IN")}</strong>
                <button onClick={() => remove(item.id)}>Remove</button>
              </div>
            ))}
          </div>
          <div className="cart-total">
            <span>Subtotal</span>
            <strong>₹{total.toLocaleString("en-IN")}</strong>
          </div>
          <Link className="button" to="/checkout">
            Checkout <span>→</span>
          </Link>
          <br />
          <button className="text-button" onClick={clear}>
            Clear cart
          </button>
        </>
      )}
    </main>
  );
}

function Wishlist() {
  const { items } = useWishlist();
  return (
    <main className="page">
      <p className="eyebrow">Saved for later</p>
      <h1>Wishlist.</h1>
      {items.length ? (
        <section className="product-grid">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </section>
      ) : (
        <div className="empty">
          <p className="lede">Save products you want to come back to.</p>
          <Link className="button" to="/products">
            Explore products <span>→</span>
          </Link>
        </div>
      )}
    </main>
  );
}

function NotFound() {
  return (
    <main className="page empty">
      <p className="eyebrow">404</p>
      <h1>That page wandered off.</h1>
      <p>Let’s get you back to something useful.</p>
      <Link className="button" to="/">
        Return home <span>→</span>
      </Link>
    </main>
  );
}

function Checkout() {
  const { session } = useAuth();
  const { items, clear } = useCart();
  const [form, setForm] = useState({
    name: session?.user?.name || "",
    line1: "",
    city: "",
    state: "",
    postalCode: ""
  });
  const [message, setMessage] = useState("");
  const [orderId, setOrderId] = useState("");
  const [pendingOrderId, setPendingOrderId] = useState("");
  const [saving, setSaving] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = appliedCoupon ? appliedCoupon.discount : 0;
  const finalTotal = Math.max(0, subtotal - discount);

  async function applyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code || !session || applyingCoupon) return;
    setApplyingCoupon(true);
    setCouponError("");
    try {
      const result = await couponsApi.validate(
        session.token,
        code,
        items.map((item) => ({ product: String(item.id), quantity: item.quantity }))
      );
      setAppliedCoupon(result);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message);
    } finally {
      setApplyingCoupon(false);
    }
  }

  if (!session) {
    return (
      <main className="page empty">
        <p className="eyebrow">Checkout</p>
        <h1>Sign in to continue.</h1>
        <Link className="button" to="/account">
          Go to account <span>→</span>
        </Link>
      </main>
    );
  }
  if (!items.length && !orderId && !pendingOrderId) {
    return (
      <main className="page empty">
        <p className="eyebrow">Checkout</p>
        <h1>Your cart is empty.</h1>
        <Link className="button" to="/products">
          Browse products <span>→</span>
        </Link>
      </main>
    );
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");

    try {
      // Order-first flow: server computes authoritative total & reserves stock atomically.
      const paymentsEnabled = import.meta.env.VITE_ENABLE_PAYMENTS === "true";
      let activeOrderId = pendingOrderId;
      if (!activeOrderId) {
        const order = await orderApi.create(session.token, {
          items: items.map((item) => ({ product: String(item.id), quantity: item.quantity })),
          shippingAddress: form,
          paymentMethod: paymentsEnabled ? "online" : "cod",
          ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {})
        });
        activeOrderId = order._id;
        setPendingOrderId(activeOrderId);
      }

      if (paymentsEnabled) {
        // Server derives payable amount from the persisted order ID (never from client).
        const payment = await paymentApi.createOrder(session.token, activeOrderId);
        if (payment.keyId === "mock") {
          await paymentApi.verify(session.token, {
            orderId: activeOrderId,
            paymentOrderId: payment.paymentOrderId,
            paymentId: payment.mockPaymentId,
            signature: payment.mockSignature
          });
        } else {
          const loaded = await loadRazorpay();
          if (!loaded) throw new Error("Unable to load Razorpay checkout");
          await new Promise((resolve, reject) => {
            const modal = new window.Razorpay({
              key: payment.keyId,
              amount: payment.amount,
              currency: payment.currency,
              order_id: payment.paymentOrderId,
              handler: async (response) => {
                try {
                  await paymentApi.verify(session.token, {
                    orderId: activeOrderId,
                    paymentOrderId: response.razorpay_order_id,
                    paymentId: response.razorpay_payment_id,
                    signature: response.razorpay_signature
                  });
                  resolve();
                } catch (error) {
                  reject(error);
                }
              },
              modal: { ondismiss: () => reject(new Error("Payment cancelled. You can retry payment below or view your order.")) }
            });
            modal.open();
          });
        }
      }

      clear();
      setPendingOrderId("");
      setOrderId(activeOrderId);
      setMessage(
        import.meta.env.VITE_ENABLE_PAYMENTS === "true"
          ? "Payment verified and order placed successfully."
          : "Order placed successfully."
      );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page auth-page">
      <p className="eyebrow">Almost there</p>
      <h1>Checkout.</h1>
      {orderId ? (
        <div className="empty">
          <p className="success-message">{message}</p>
          <p className="order-reference">
            Order reference: <strong>#{orderId.slice(-8)}</strong>
          </p>
          <div className="admin-links">
            <Link className="button" to={`/orders/${orderId}`}>
              View order <span>→</span>
            </Link>
            <Link className="text-button" to="/orders">
              View all orders →
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={submit}>
          <label>
            Name
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              disabled={Boolean(pendingOrderId)}
              required
            />
          </label>
          <label>
            Address
            <input
              value={form.line1}
              onChange={(e) => setForm({ ...form, line1: e.target.value })}
              disabled={Boolean(pendingOrderId)}
              required
            />
          </label>
          <label>
            City
            <input
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              disabled={Boolean(pendingOrderId)}
              required
            />
          </label>
          <label>
            State
            <input
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              disabled={Boolean(pendingOrderId)}
              required
            />
          </label>
          <label>
            Postal code
            <input
              value={form.postalCode}
              onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
              disabled={Boolean(pendingOrderId)}
              required
            />
          </label>
          <div className="coupon-box">
            <label>
              Coupon code (optional)
              <div className="coupon-row">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. SAVE10)"
                  disabled={Boolean(pendingOrderId) || applyingCoupon}
                />
                <button
                  type="button"
                  className="coupon-apply-btn"
                  onClick={applyCoupon}
                  disabled={Boolean(pendingOrderId) || applyingCoupon || !couponInput.trim()}
                >
                  {applyingCoupon ? "Checking…" : "Apply"}
                </button>
              </div>
            </label>
            {couponError && <p className="form-error">{couponError}</p>}
            {appliedCoupon && (
              <div className="coupon-applied">
                <span>Applied <strong>{appliedCoupon.code}</strong> (−₹{discount.toLocaleString("en-IN")})</span>
                <button type="button" className="text-button" onClick={() => { setAppliedCoupon(null); setCouponInput(""); }}>
                  Remove
                </button>
              </div>
            )}
            <div className="checkout-summary">
              <div><span>Subtotal</span><span>₹{subtotal.toLocaleString("en-IN")}</span></div>
              {appliedCoupon && <div><span>Discount ({appliedCoupon.code})</span><span className="discount-text">−₹{discount.toLocaleString("en-IN")}</span></div>}
              <div className="checkout-total"><strong>Payable total</strong><strong>₹{finalTotal.toLocaleString("en-IN")}</strong></div>
            </div>
          </div>

          {import.meta.env.VITE_ENABLE_PAYMENTS !== "true" && (
            <p className="order-reference">
              Demo storefront: online payments are currently disabled. Orders are recorded as Cash on Delivery (no real money is charged and no physical products are shipped).
            </p>
          )}
          {message && <p className="form-error">{message}</p>}
          <button className="button" type="submit" disabled={saving}>
            {saving
              ? "Processing…"
              : pendingOrderId
                ? "Retry payment"
                : import.meta.env.VITE_ENABLE_PAYMENTS === "true"
                  ? "Pay & place order"
                  : "Place order"}{" "}
            <span>→</span>
          </button>
          {pendingOrderId && (
            <div className="admin-links">
              <Link className="text-button" to={`/orders/${pendingOrderId}`}>
                View pending order #{pendingOrderId.slice(-8)} →
              </Link>
            </div>
          )}
        </form>
      )}
    </main>
  );
}

function OrderHistory() {
  const { session } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    orderApi
      .list(session.token)
      .then(setOrders)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [session]);

  if (!session) {
    return (
      <main className="page empty">
        <p className="eyebrow">Orders</p>
        <h1>Sign in to view orders.</h1>
        <Link className="button" to="/account">
          Go to account <span>→</span>
        </Link>
      </main>
    );
  }

  const visibleOrders =
    statusFilter === "all" ? orders : orders.filter((order) => order.status === statusFilter);

  return (
    <main className="page">
      <p className="eyebrow">Your history</p>
      <h1>Orders.</h1>
      {loading && <p className="lede">Loading orders…</p>}
      {error && <p className="form-error">{error}</p>}
      {!loading && !error && !orders.length && (
        <p className="lede">Your completed orders will appear here.</p>
      )}
      {orders.length > 0 && (
        <div className="catalog-tools">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter orders by status"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      )}
      {orders.length > 0 && !visibleOrders.length && (
        <p className="lede">No orders match this status.</p>
      )}
      <div className="cart-list">
        {visibleOrders.map((order) => (
          <Link className="cart-row" to={`/orders/${order._id}`} key={order._id}>
            <span>
              #{order._id.slice(-6)} · {new Date(order.createdAt).toLocaleDateString()}
            </span>
            <strong>₹{order.total.toLocaleString("en-IN")}</strong>
            <span>{order.status}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}

function Admin() {
  const { session } = useAuth();
  const [form, setForm] = useState({ name: "", category: "", price: "", stock: "", description: "" });
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  if (!session || session.user.role !== "admin") {
    return (
      <main className="page empty">
        <p className="eyebrow">Admin</p>
        <h1>Admin access required.</h1>
        <Link className="button" to="/">
          Back home <span>→</span>
        </Link>
      </main>
    );
  }

  return (
    <main className="page auth-page">
      <p className="eyebrow">Catalog management</p>
      <h1>Add a product.</h1>
      <div className="admin-links">
        <Link className="text-button" to="/admin/analytics">
          Analytics →
        </Link>
        <Link className="text-button" to="/admin/catalog">
          Manage existing products →
        </Link>
        <Link className="text-button" to="/admin/orders">
          Manage orders →
        </Link>
        <Link className="text-button" to="/admin/coupons">
          Coupons →
        </Link>
        <Link className="text-button" to="/admin/reviews">
          Reviews →
        </Link>
        <Link className="text-button" to="/admin/notifications">
          Notifications →
        </Link>
      </div>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (saving) return;
          setSaving(true);
          setMessage("");
          try {
            await productsApi.create(session.token, {
              ...form,
              price: Number(form.price),
              stock: Number(form.stock)
            });
            setForm({ name: "", category: "", price: "", stock: "", description: "" });
            setMessage("Product created successfully.");
          } catch (error) {
            setMessage(error.message);
          } finally {
            setSaving(false);
          }
        }}
      >
        <label>
          Name
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </label>
        <label>
          Category
          <input
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            required
          />
        </label>
        <label>
          Price
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            required
          />
        </label>
        <label>
          Stock
          <input
            type="number"
            min="0"
            step="1"
            value={form.stock}
            onChange={(e) => setForm({ ...form, stock: e.target.value })}
            required
          />
        </label>
        <label>
          Description
          <input
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </label>
        {message && (
          <p className={message.includes("successfully") ? "success-message" : "form-error"}>
            {message}
          </p>
        )}
        <button className="button" type="submit" disabled={saving}>
          {saving ? "Creating…" : "Create product"} <span>→</span>
        </button>
      </form>
    </main>
  );
}

function Account() {
  const { session, signIn, signUp, signOut } = useAuth();
  const [registering, setRegistering] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [providers, setProviders] = useState({ local: true, googleEnabled: false });
  const [myReviews, setMyReviews] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    authApi.providers().then(setProviders).catch(() => {});
  }, []);

  useEffect(() => {
    if (session?.token) {
      reviewsApi.mine(session.token).then(setMyReviews).catch(() => setMyReviews([]));
    } else {
      setMyReviews([]);
    }
  }, [session?.token]);

  if (session) {
    return (
      <main className="page">
        <p className="eyebrow">Account profile</p>
        <h1>Hello, {session.user.name}.</h1>
        <p className="lede">
          {session.user.email} · Sign-in: {session.user.authProvider || "local"} · Role: {session.user.role}
        </p>
        <div className="admin-links">
          <Link className="button" to="/orders">
            View orders <span>→</span>
          </Link>
          <Link className="text-button" to="/wishlist">
            Wishlist →
          </Link>
          <Link className="text-button" to="/compare">
            Compare →
          </Link>
          {session.user.role === "admin" && (
            <>
              <Link className="text-button" to="/admin/analytics">Analytics →</Link>
              <Link className="text-button" to="/admin/orders">Admin orders →</Link>
              <Link className="text-button" to="/admin/coupons">Coupons →</Link>
              <Link className="text-button" to="/admin/reviews">Moderate reviews →</Link>
              <Link className="text-button" to="/admin/notifications">Notifications →</Link>
            </>
          )}
        </div>
        <button
          className="text-button"
          onClick={() => {
            signOut();
            navigate("/");
          }}
        >
          Sign out
        </button>

        <section className="rec-section">
          <div className="section-head">
            <div>
              <p className="eyebrow">Your feedback</p>
              <h2>My reviews ({myReviews.length}).</h2>
            </div>
          </div>
          {!myReviews.length ? (
            <p className="lede">Reviews you submit on products will appear here.</p>
          ) : (
            <div className="cart-list">
              {myReviews.map((r) => (
                <div className="cart-row" key={r.id}>
                  <span>
                    {r.product ? (
                      <Link to={`/products/${r.product.id}`}><strong>{r.product.name}</strong></Link>
                    ) : (
                      <strong>Product</strong>
                    )}{" "}
                    · {r.rating}★ · {r.title}
                  </span>
                  <span className="match-chip">{r.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="page auth-page">
      <p className="eyebrow">Welcome to shopwise+</p>
      <h1>{registering ? "Create your account." : "Welcome back."}</h1>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (saving) return;
          setSaving(true);
          setError("");
          try {
            if (registering) await signUp(form);
            else await signIn({ email: form.email, password: form.password });
          } catch (err) {
            setError(err.message);
          } finally {
            setSaving(false);
          }
        }}
      >
        {registering && (
          <label>
            Name
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            minLength="8"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="button" type="submit" disabled={saving}>
          {saving ? "Please wait…" : registering ? "Create account" : "Sign in"} <span>→</span>
        </button>
      </form>
      <div className="oauth-box">
        <button type="button" className="oauth-btn" disabled={!providers.googleEnabled}>
          Continue with Google {!providers.googleEnabled && "(not configured)"}
        </button>
        {!providers.googleEnabled && (
          <p className="order-reference oauth-note">
            Google Sign-In activates automatically once `GOOGLE_CLIENT_ID` is configured on the server.
          </p>
        )}
      </div>
      <button
        className="text-button"
        onClick={() => {
          setError("");
          setRegistering(!registering);
        }}
      >
        {registering ? "Already have an account? Sign in" : "New here? Create an account"}
      </button>
      {!registering && (
        <Link className="text-button" to="/forgot-password">
          Forgot password?
        </Link>
      )}
    </main>
  );
}

export default function App() {
  return (
    <Layout>
      <Suspense fallback={<main className="page empty"><p className="lede">Loading page…</p></main>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetailsPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<OrderHistory />} />
          <Route path="/orders/:id" element={<OrderDetailsPage />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
          <Route path="/admin/catalog" element={<AdminCatalogPage />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/admin/coupons" element={<AdminCouponsPage />} />
          <Route path="/admin/reviews" element={<AdminReviewsPage />} />
          <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/account" element={<Account />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}
