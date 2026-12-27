import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import { useCart } from "./context/CartContext.jsx";
import { useCompare } from "./context/CompareContext.jsx";
import { useMotion } from "./context/MotionContext.jsx";
import { useTheme } from "./context/ThemeContext.jsx";
import { useToast } from "./context/ToastContext.jsx";
import { useWishlist } from "./context/WishlistContext.jsx";
import AdminSidebar from "./components/admin/AdminSidebar.jsx";
import CartDrawer from "./components/cart/CartDrawer.jsx";
import useDialogFocus from "./hooks/useDialogFocus.js";
import Chatbot from "./components/assistant/Chatbot.jsx";
import HomeStage from "./components/home/HomeStage.jsx";
import Showcase from "./components/home/Showcase.jsx";
import RollingNumber from "./components/common/RollingNumber.jsx";
import useGridFlip from "./hooks/useGridFlip.js";
import usePresence from "./hooks/usePresence.js";
import { flyToCart, flyToTray, openProduct } from "./utils/motion.js";
import {
  IconArrowRight,
  IconBag,
  IconClose,
  IconEye,
  IconEyeOff,
  IconHeart,
  IconMenu,
  IconMoon,
  IconSearch,
  IconStar,
  IconSun,
  IconTrash
} from "./components/common/Icons.jsx";
import ProductDetailsPage from "./pages/ProductDetailsPage.jsx";
import PwaManager from "./components/common/PwaManager.jsx";
import QuickViewModal from "./components/product/QuickViewModal.jsx";
import { authApi, couponsApi, orderApi, paymentApi, productsApi, recommendationsApi, reviewsApi } from "./services/api";
import { loadRazorpay } from "./services/razorpay.js";
import { CATEGORY_IMAGES, getPrimaryImage, getProductTone, getSecondaryImage, HERO_IMAGE, isWaitingForImages, modelKeyOf, pickFeatured, pickShowcase, responsiveImage } from "./utils/productMedia.js";
import ImagePlaceholder from "./components/product/ImagePlaceholder.jsx";


// Route-based code splitting keeps secondary & admin bundles off the initial storefront payload.
// ProductDetailsPage stays eagerly loaded to avoid a cold-chunk waterfall on mobile LCP.
const ComparePage = lazy(() => import("./pages/ComparePage.jsx"));
const AdminOrders = lazy(() => import("./components/admin/AdminOrders.jsx"));
const AdminAnalyticsPage = lazy(() => import("./components/admin/AdminAnalyticsPage.jsx"));
const AdminCatalogPage = lazy(() => import("./components/admin/AdminCatalogPage.jsx"));
const AdminCouponsPage = lazy(() => import("./components/admin/AdminCouponsPage.jsx"));
const AdminNotificationsPage = lazy(() => import("./components/admin/AdminNotificationsPage.jsx"));
const AdminReviewsPage = lazy(() => import("./components/admin/AdminReviewsPage.jsx"));
const OrderDetailsPage = lazy(() => import("./pages/OrderDetailsPage.jsx"));
const ForgotPasswordPage = lazy(() =>
  import("./pages/PasswordResetPages.jsx").then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import("./pages/PasswordResetPages.jsx").then((m) => ({ default: m.ResetPasswordPage }))
);

const demoFallbackProducts = [
  { id: "demo-1", name: "Cloud Knit Sneakers", category: "Footwear", price: 2499, stock: 12, tone: "violet" },
  { id: "demo-2", name: "Everyday Canvas Tote", category: "Accessories", price: 1299, stock: 24, tone: "sunset" },
  { id: "demo-3", name: "Minimal Desk Lamp", category: "Home", price: 1899, stock: 8, tone: "ocean" }
];

const PAGE_SIZE = 12;
const BUDGETS = [1000, 2000, 3000, 5000];
const POPULAR_SEARCHES = [
  "Headphones under ₹3,000",
  "Sleeve for a 15-inch laptop",
  "Insulated mugs for travelling",
  "Desk lamps"
];

function readJsonStorage(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : fallback;
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function CompareTray() {
  const { items, notice, remove, clear } = useCompare();
  const location = useLocation();
  const browsing = !/^\/(compare|cart|checkout|orders|account|admin)(\/|$)/.test(location.pathname);
  const { mounted, layer } = usePresence(browsing && Boolean(items.length || notice), 180);
  if (!mounted) return null;
  return (
    <aside className="compare-tray" {...layer} aria-label="Product comparison tray">
      <div className="compare-tray-items">
        <strong>Compare ({items.length}/4)</strong>
        {items.map((item) => {
          const img = getPrimaryImage(item);
          return (
            <span className="match-chip compare-chip" key={item.id} data-id={item.id}>
              {img && <img src={img.url} alt="" className="compare-chip-img" />}
              <span className="compare-chip-name">{item.name}</span>
              <button type="button" onClick={() => remove(item.id)} aria-label={`Remove ${item.name}`}>×</button>
            </span>
          );
        })}
        {notice && <span className="form-error-inline">{notice}</span>}
      </div>
      <div className="compare-tray-actions">
        {items.length >= 2 && (
          <Link className="button compare-go" to="/compare">
            Compare now
          </Link>
        )}
        <button type="button" className="text-button" onClick={clear}>Clear</button>
      </div>
    </aside>
  );
}

function Footer({ onOpenChat }) {
  const { reduced, toggle: toggleMotion } = useMotion();
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand-col">
          <Link className="brand" to="/">shopwise<span>+</span></Link>
          <p className="footer-tagline">
            Everyday essentials paired with natural-language search, side-by-side comparison, and verified catalog pricing.
          </p>
        </div>
        <div className="footer-col">
          <h2>Shop</h2>
          <Link to="/products">All Products</Link>
          <Link to="/compare">Compare Items</Link>
          <Link to="/wishlist">Wishlist</Link>
          <Link to="/cart">Shopping Cart</Link>
        </div>
        <div className="footer-col">
          <h2>Account</h2>
          <Link to="/account">Sign In / Profile</Link>
          <Link to="/orders">Order History</Link>
          <button type="button" className="footer-link-btn" onClick={onOpenChat}>
            Shopping Assistant
          </button>
          <button type="button" className="footer-link-btn" onClick={toggleMotion}>
            Motion: {reduced ? "Reduced" : "Full"}
          </button>
        </div>
        <div className="footer-col">
          <h2>Demo Notice</h2>
          <p className="footer-meta">
            This is a portfolio demo. Products, brands and specifications are fictional, and product images are AI-generated. Online payments, live email and cloud uploads are switched off.
          </p>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Shopwise+ · Avani D Poojary</span>
        <span>MIT License · Hosted on Vercel</span>
      </div>
    </footer>
  );
}

/** The copper line under the current page slides to the next one instead of blinking. */
function DesktopNav({ children }) {
  const navRef = useRef(null);
  const lineRef = useRef(null);
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const place = () => {
      const active = navRef.current?.querySelector("a.active");
      const line = lineRef.current;
      if (!line) return;
      line.style.opacity = active ? "1" : "0";
      if (active) line.style.transform = `translateX(${active.offsetLeft}px) scaleX(${active.offsetWidth / 100})`;
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(navRef.current);
    return () => resize.disconnect();
  }, [pathname]);
  return (
    <nav ref={navRef} className="desktop-nav" aria-label="Primary navigation">
      {children}
      <span ref={lineRef} className="nav-line" aria-hidden="true" />
    </nav>
  );
}

function Layout({ children, chatOpen, setChatOpen }) {
  const { count } = useCart();
  const { items: wishlistItems } = useWishlist();
  const { session } = useAuth();
  const { dark, toggle } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const firstPath = useRef(location.pathname);
  const [navigated, setNavigated] = useState(false);
  useEffect(() => {
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
    if (location.pathname !== firstPath.current) setNavigated(true);
  }, [location.pathname]);
  const menu = usePresence(mobileMenuOpen, 200);

  const mobileNavRef = useDialogFocus(mobileMenuOpen, () => setMobileMenuOpen(false));

  return (
    <>
      <a className="skip-link" href="#content">Skip to main content</a>
      <header className={`topbar ${scrolled ? "scrolled" : ""}`}>
        <div className="topbar-inner">
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            <IconMenu size={20} />
          </button>

          <Link className="brand" to="/">
            shopwise<span>+</span>
          </Link>

          <DesktopNav>
            <NavLink to="/" end>Discover</NavLink>
            <NavLink to="/products">Products</NavLink>
            <NavLink to="/compare">Compare</NavLink>
            <NavLink to="/wishlist">
              Wishlist{wishlistItems.length > 0 && <b className="nav-count-dot" aria-label={`${wishlistItems.length} saved`}>{wishlistItems.length}</b>}
            </NavLink>
            {session?.user?.role === "admin" && <NavLink to="/admin/analytics">Admin</NavLink>}
          </DesktopNav>

          <div className="topbar-actions">
            <Link className="icon-btn nav-search-btn" to="/products?focus=search" aria-label="Search catalog">
              <IconSearch size={18} />
            </Link>
            <button
              type="button"
              className="icon-btn drawer-bag-btn"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`Open cart (${count})`}
            >
              <IconBag size={18} />
              {count > 0 && <span className="bag-mini-badge" key={count}>{count}</span>}
            </button>
            <button type="button" className="theme-toggle icon-btn" onClick={toggle} aria-label="Toggle theme">
              {dark ? <IconSun size={18} /> : <IconMoon size={18} />}
            </button>
            <Link className="avatar" aria-label="Account" to="/account" title={session?.user?.name || "Account"}>
              {session?.user?.name?.[0]?.toUpperCase() || "A"}
            </Link>
          </div>
        </div>
      </header>

      {menu.mounted && (
        <div className="drawer-backdrop" {...menu.layer} role="presentation" onClick={() => setMobileMenuOpen(false)}>
          <aside ref={mobileNavRef} className="mobile-nav-drawer" role="dialog" aria-modal="true" aria-label="Mobile navigation" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <span className="brand">shopwise<span>+</span></span>
              <button type="button" className="icon-btn" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation menu">
                <IconClose size={20} />
              </button>
            </div>
            <nav className="mobile-nav-links">
              <NavLink to="/" end onClick={() => setMobileMenuOpen(false)}>Discover</NavLink>
              <NavLink to="/products" onClick={() => setMobileMenuOpen(false)}>Products</NavLink>
              <NavLink to="/compare" onClick={() => setMobileMenuOpen(false)}>Compare</NavLink>
              <NavLink to="/wishlist" onClick={() => setMobileMenuOpen(false)}>Wishlist ({wishlistItems.length})</NavLink>
              <NavLink to="/cart" onClick={() => setMobileMenuOpen(false)}>Cart ({count})</NavLink>
              <NavLink to="/orders" onClick={() => setMobileMenuOpen(false)}>Orders</NavLink>
              <NavLink to="/account" onClick={() => setMobileMenuOpen(false)}>Account</NavLink>
              {session?.user?.role === "admin" && (
                <NavLink to="/admin/analytics" onClick={() => setMobileMenuOpen(false)}>Admin Suite</NavLink>
              )}
            </nav>
            <div className="mobile-nav-foot">
              <button type="button" className="button w-full" onClick={() => { setMobileMenuOpen(false); setChatOpen(true); }}>
                Open Assistant
              </button>
            </div>
          </aside>
        </div>
      )}

      <div id="content" tabIndex={-1} data-navigated={navigated ? "yes" : "no"}>{children}</div>

      <CartDrawer open={cartDrawerOpen} onClose={() => setCartDrawerOpen(false)} />
      <PwaManager />
      <CompareTray />
      <Chatbot open={chatOpen} setOpen={setChatOpen} />
      <Footer onOpenChat={() => setChatOpen(true)} />
    </>
  );
}

// Three cards per row on wide screens, two below. The first card on the homepage is twice as wide.
const CARD_SIZES = "(min-width: 1360px) 400px, (min-width: 901px) 30vw, 46vw";
const LARGE_CARD_SIZES = "(min-width: 1360px) 820px, (min-width: 901px) 61vw, 46vw";

/** Search explains itself in engine terms; shoppers get plain words. */
const PLAIN_REASONS = { "Typo-tolerant match": "Close to your search", "Semantic intent match": "Related to your search" };
const plainReason = (text) => PLAIN_REASONS[text] || text;

function ProductCard({ product, reason, onQuickView, priority = false, large = false }) {
  const { add } = useCart();
  const { toggle, has } = useWishlist();
  const { toggle: toggleCompare, has: isComparing } = useCompare();
  const { reduced } = useMotion();
  const toast = useToast();
  const navigate = useNavigate();
  const [addedPulse, setAddedPulse] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const mediaRef = useRef(null);
  const photoRef = useRef(null);
  const productPath = `/products/${product.id}`;

  const outOfStock = Number.isFinite(product.stock) && product.stock < 1;
  const lowStock = !outOfStock && Number.isFinite(product.stock) && product.stock <= 5;
  const displayReason = reason ?? plainReason(product.reason || product.matchReasons?.[0] || "");
  const primaryImg = getPrimaryImage(product);
  const secondaryImg = getSecondaryImage(product);
  const saved = has(product.id);

  function handleAdd() {
    if (outOfStock) return;
    add(product);
    flyToCart(photoRef.current);
    toast.success(`Added ${product.name} to cart`);
    setAddedPulse(true);
    setTimeout(() => setAddedPulse(false), 900);
  }

  // The photo leans a couple of degrees towards the cursor. Text and buttons stay still.
  function handleTiltMove(e) {
    if (reduced || e.pointerType !== "mouse" || !mediaRef.current) return;
    const rect = mediaRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
    const y = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
    mediaRef.current.style.transform = `perspective(900px) rotateX(${(-y * 4.5).toFixed(2)}deg) rotateY(${(x * 4.5).toFixed(2)}deg)`;
  }

  function handleTiltReset() {
    if (mediaRef.current) mediaRef.current.style.transform = "";
  }

  const open = (event) => openProduct(event, { navigate, product, path: productPath, photo: photoRef.current });

  return (
    <article className="product-tile" data-flip-id={product.id}>
      <div ref={mediaRef} className="product-media" onPointerMove={handleTiltMove} onPointerLeave={handleTiltReset}>
        <Link
          to={productPath}
          onClick={open}
          className={`product-image ${primaryImg || isWaitingForImages(product) ? "has-photo" : getProductTone(product)}`}
        >
          {primaryImg ? (
            <>
              <img
                ref={photoRef}
                {...responsiveImage(primaryImg, large ? LARGE_CARD_SIZES : CARD_SIZES)}
                alt={primaryImg.alt || product.name}
                width="800"
                height="800"
                className="product-photo primary"
                loading={priority ? "eager" : "lazy"}
                fetchPriority={priority ? "high" : undefined}
                decoding="async"
              />
              {secondaryImg && (
                <img
                  {...responsiveImage(secondaryImg, large ? LARGE_CARD_SIZES : CARD_SIZES)}
                  alt=""
                  aria-hidden="true"
                  className="product-photo secondary"
                  loading="lazy"
                  decoding="async"
                />
              )}
            </>
          ) : isWaitingForImages(product) ? (
            <ImagePlaceholder name={product.name} />
          ) : (
            <>
              <span>{product.category}</span>
              <div>{product.name.split(" ").slice(0, 2).join(" ")}</div>
            </>
          )}
        </Link>

        {outOfStock ? (
          <span className="card-badge out">Sold out</span>
        ) : lowStock ? (
          <span className="card-badge low">Only {product.stock} left</span>
        ) : null}

        <div className="card-float-actions">
          <button
            type="button"
            className={`heart ${saved ? "is-saved" : ""} ${justSaved ? "just-saved" : ""}`}
            onAnimationEnd={() => setJustSaved(false)}
            onClick={() => {
              setJustSaved(!saved);
              toggle(product);
              toast.info(saved ? `Removed ${product.name} from wishlist` : `Saved ${product.name} to wishlist`);
            }}
            aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            aria-pressed={saved}
          >
            <IconHeart size={16} filled={saved} />
          </button>
          {onQuickView && (
            <button
              type="button"
              className="quickview-fab"
              onClick={() => onQuickView(product)}
              aria-label={`Quick view ${product.name}`}
              title="Quick view"
            >
              <IconEye size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="product-meta">
        <div className="product-meta-main">
          <Link to={productPath} onClick={open}>
            <h3>{product.name}</h3>
          </Link>
          <p className="product-cat">{outOfStock ? "Out of stock" : product.familyName || product.category}</p>
          {product.ratingCount > 0 && (
            <p className="rating-inline">
              <IconStar size={12} filled />
              <span>{Number(product.ratingAverage).toFixed(1)} ({product.ratingCount})</span>
            </p>
          )}
          {displayReason && <p className="rec-reason">{displayReason}</p>}
          <button
            type="button"
            className={`compare-toggle ${isComparing(product.id) ? "active" : ""}`}
            onClick={() => {
              toggleCompare(product);
              if (!isComparing(product.id)) flyToTray(photoRef.current, product.id);
            }}
          >
            {isComparing(product.id) ? "Comparing" : "+ Compare"}
          </button>
        </div>

        <div className="product-price">
          <strong>₹{product.price.toLocaleString("en-IN")}</strong>
          <button
            type="button"
            className={`add-btn ${addedPulse ? "is-added" : ""}`}
            onClick={handleAdd}
            disabled={outOfStock}
          >
            {outOfStock ? "Sold out" : addedPulse ? "Added" : "Add"}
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

function ProductSkeletonGrid({ count = 6 }) {
  return (
    <section className="product-grid" aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }, (_, idx) => (
        <article className="product-tile skeleton-tile" key={idx} aria-hidden="true">
          <div className="product-media skeleton-block" />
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

/** The picture follows the cursor by a few pixels inside its frame, like looking through a window. */
function DepartmentCard({ category }) {
  const { reduced } = useMotion();
  const frameRef = useRef(null);
  function look(event) {
    if (reduced || event.pointerType !== "mouse") return;
    const box = frameRef.current.getBoundingClientRect();
    frameRef.current.style.setProperty("--look-x", (0.5 - (event.clientX - box.left) / box.width).toFixed(3));
    frameRef.current.style.setProperty("--look-y", (0.5 - (event.clientY - box.top) / box.height).toFixed(3));
  }
  function rest() {
    frameRef.current.style.removeProperty("--look-x");
    frameRef.current.style.removeProperty("--look-y");
  }
  return (
    <Link to={`/products?category=${encodeURIComponent(category.name)}`} className="category-card" onPointerMove={look} onPointerLeave={rest}>
      <span className="category-card-frame" ref={frameRef}>
        {category.image && <img src={category.image} alt={category.name} loading="lazy" />}
      </span>
      <div className="category-card-overlay">
        <strong>{category.name}</strong>
        <span>{category.count} item{category.count === 1 ? "" : "s"}</span>
      </div>
    </Link>
  );
}

function Home({ onOpenChat, onQuickView }) {
  const { items, loading, error } = useProducts();
  const { session } = useAuth();
  const [recs, setRecs] = useState(null);

  useEffect(() => {
    const recentIds = readJsonStorage("shopwise-recent", []);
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

  const categories = useMemo(() => {
    const map = new Map();
    for (const p of items) {
      map.set(p.category, (map.get(p.category) || 0) + 1);
    }
    return [...map.entries()].map(([name, count]) => ({
      name,
      count,
      image: CATEGORY_IMAGES[name] || getPrimaryImage(items.find((i) => i.category === name))?.url
    }));
  }, [items]);

  const featuredProduct = useMemo(
    () => items.find((p) => modelKeyOf(p) === "studio-wireless-headphones") || null,
    [items]
  );
  // Four different kinds of products get the large showcase; the grid below leads with the others.
  const showcase = useMemo(() => pickShowcase(items, featuredProduct), [items, featuredProduct]);
  const selected = useMemo(() => {
    const shownAbove = new Set(showcase.map((p) => p.id));
    const picks = pickFeatured(items, items.length);
    return [...picks.filter((p) => !shownAbove.has(p.id) && !isWaitingForImages(p)), ...picks.filter((p) => shownAbove.has(p.id)), ...picks.filter(isWaitingForImages)].slice(0, 6);
  }, [items, showcase]);

  return (
    <main className="home-main">
      <HomeStage product={featuredProduct} loading={loading} />

      <section className="home-section goods" id="selected-goods" tabIndex={-1} aria-labelledby="goods-title">
        <div className="section-head">
          <h2 id="goods-title">Selected goods</h2>
          <Link to="/products">View all products</Link>
        </div>
        {error && <p className="form-error">{error}</p>}
        {loading ? (
          <ProductSkeletonGrid count={6} />
        ) : (
          <section className="product-grid is-editorial">
            {selected.map((product, idx) => (
              <ProductCard key={product.id} product={product} onQuickView={onQuickView} large={idx === 0} priority={idx < 3} />
            ))}
          </section>
        )}
      </section>

      {showcase.length === 4 && <Showcase products={showcase} />}

      {categories.length > 0 && (
        <section className="home-section">
          <div className="section-head">
            <h2>Departments</h2>
            <Link to="/products">Browse the catalog</Link>
          </div>
          <div className="category-grid">
            {categories.map((cat) => <DepartmentCard key={cat.name} category={cat} />)}
          </div>
        </section>
      )}

      <section className="home-section helpers" aria-labelledby="helpers-title">
        <h2 id="helpers-title">Three ways to decide faster</h2>
        <ul>
          <li>
            <Link to="/products?focus=search">Search the way you would ask</Link>
            <p>“Headphones under ₹2,000” works, and so does a typo.</p>
          </li>
          <li>
            <Link to="/compare">Put up to four side by side</Link>
            <p>Specifications line up in one table, with the differences marked.</p>
          </li>
          <li>
            <button type="button" onClick={onOpenChat}>Ask the shopping assistant</button>
            <p>It answers from this catalog, with links to what it suggests.</p>
          </li>
        </ul>
      </section>

      {recs?.recommendedForYou?.length > 0 && recs.strategy !== "empty" && (
        <section className="home-section">
          <div className="section-head">
            <h2>{recs.strategy === "cold-start" ? "Popular right now" : "Recommended for you"}</h2>
            <Link to="/products">Explore all products</Link>
          </div>
          <div className="product-grid">
            {recs.recommendedForYou.slice(0, 3).map((product) => (
              <ProductCard key={`rec-${product.id}`} product={product} onQuickView={onQuickView} />
            ))}
          </div>
        </section>
      )}

      {recs?.recentlyViewed?.length > 0 && (
        <section className="home-section">
          <div className="section-head">
            <h2>Recently viewed</h2>
            <button type="button" className="text-button" onClick={clearHistory}>
              Clear history
            </button>
          </div>
          <div className="product-grid">
            {recs.recentlyViewed.slice(0, 3).map((product) => (
              <ProductCard key={`recent-${product.id}`} product={product} onQuickView={onQuickView} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function Products({ onQuickView }) {
  const { items, loading, error } = useProducts();
  const location = useLocation();
  const navigate = useNavigate();
  const { replace: compareThese } = useCompare();
  const initialCat = new URLSearchParams(location.search).get("category") || "All";
  const [family, setFamily] = useState(() => new URLSearchParams(location.search).get("family") || "");
  const [budget, setBudget] = useState("");
  const [shown, setShown] = useState(PAGE_SIZE);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(initialCat);
  const [sortBy, setSortBy] = useState("featured");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [smartResult, setSmartResult] = useState(null);
  const [searching, setSearching] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => readJsonStorage("shopwise-searches", []));
  const reqIdRef = useRef(0);
  const searchInputRef = useRef(null);

  const { reduced } = useMotion();
  const gridRef = useGridFlip(reduced);

  const categories = ["All", ...new Set(items.map((item) => item.category))];
  const families = [...new Map(items.filter((p) => p.family && (category === "All" || p.category === category)).map((p) => [p.family, p.familyName])).entries()];

  function changeCategory(next) {
    setCategory(next);
    if (next !== "All" && !items.some((p) => p.family === family && p.category === next)) setFamily("");
  }

  // A new question starts at the top of the list again.
  useEffect(() => setShown(PAGE_SIZE), [query, category, family, budget, sortBy, inStockOnly]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const paramCat = params.get("category");
    if (paramCat) setCategory(paramCat);
    if (params.has("family")) setFamily(params.get("family"));
    if (params.get("focus") === "search") {
      searchInputRef.current?.focus();
    }
  }, [location.search]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSmartResult(null);
      setSearching(false);
      return;
    }
    const thisReq = ++reqIdRef.current;
    // Immediately signal searching so stale catalog items do not appear as final matches.
    setSearching(true);
    const timer = setTimeout(() => {
      productsApi
        .search({ q: trimmed, category, family })
        .then((res) => {
          if (reqIdRef.current !== thisReq) return;
          setSmartResult(res);
          setRecentSearches((prev) => {
            const next = [trimmed, ...prev.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 5);
            try { localStorage.setItem("shopwise-searches", JSON.stringify(next)); } catch { /* ignore */ }
            return next;
          });
        })
        .catch(() => {
          if (reqIdRef.current === thisReq) setSmartResult(null);
        })
        .finally(() => {
          if (reqIdRef.current === thisReq) setSearching(false);
        });
    }, 220);
    return () => clearTimeout(timer);
  }, [query, category, family]);

  const filtered = useMemo(() => {
    let base = smartResult
      ? smartResult.results
      : items.filter((item) => (category === "All" || item.category === category) && (!family || item.family === family));
    if (budget) base = base.filter((item) => item.price <= Number(budget));
    if (inStockOnly) {
      base = base.filter((item) => !Number.isFinite(item.stock) || item.stock > 0);
    }
    if (sortBy === "featured" && !smartResult) return pickFeatured(base, base.length);
    if (sortBy === "price-asc") return [...base].sort((a, b) => a.price - b.price);
    if (sortBy === "price-desc") return [...base].sort((a, b) => b.price - a.price);
    if (sortBy === "name") return [...base].sort((a, b) => a.name.localeCompare(b.name));
    return base;
  }, [items, smartResult, category, family, budget, sortBy, inStockOnly]);

  // Offer a comparison when a search found several products of one kind.
  const comparable = smartResult && filtered[0]?.family ? filtered.filter((p) => p.family === filtered[0].family).slice(0, 4) : [];

  const firstNewRef = useRef(null);
  function showMore() {
    firstNewRef.current = shown;
    setShown((n) => n + PAGE_SIZE);
  }
  // Keyboard and screen reader users continue at the first new product.
  useEffect(() => {
    if (firstNewRef.current === null) return;
    gridRef.current?.children[firstNewRef.current]?.querySelector(".product-meta a")?.focus({ preventScroll: true });
    firstNewRef.current = null;
  }, [shown, gridRef]);

  function resetAll() {
    setQuery("");
    setCategory("All");
    setFamily("");
    setBudget("");
    setSortBy("featured");
    setInStockOnly(false);
  }

  function clearRecentSearches() {
    setRecentSearches([]);
    try { localStorage.removeItem("shopwise-searches"); } catch { /* ignore */ }
  }

  const hasActiveFilters = Boolean(query.trim() || category !== "All" || family || budget || sortBy !== "featured" || inStockOnly);

  return (
    <main className="page">
      <div className="page-head-row">
        <div>
          <h1>Products</h1>
          <p className="lede">
            Search by product, category, or budget, for example “headphones under ₹2,000”.
          </p>
        </div>
        <span className="result-count" aria-live="polite" data-busy={searching ? "yes" : "no"}>
          {loading ? "Loading…" : searching ? "Searching…" : `${filtered.length} product${filtered.length === 1 ? "" : "s"}`}
        </span>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="catalog-tools">
        <div className="search-input-wrap" data-busy={searching ? "yes" : "no"}>
          <IconSearch size={16} />
          <input
            ref={searchInputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search products or budgets…"
            aria-label="Search products"
          />
          {query && (
            <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label="Clear search">
              ×
            </button>
          )}
        </div>
        <select value={category} onChange={(event) => changeCategory(event.target.value)} aria-label="Filter by category">
          {categories.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <select value={family} onChange={(event) => setFamily(event.target.value)} aria-label="Filter by type" disabled={families.length < 2}>
          <option value="">All types</option>
          {families.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <select value={budget} onChange={(event) => setBudget(event.target.value)} aria-label="Filter by budget">
          <option value="">Any price</option>
          {BUDGETS.map((n) => <option key={n} value={n}>Up to ₹{n.toLocaleString("en-IN")}</option>)}
        </select>
        <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort products">
          <option value="featured">Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="name">Name: A to Z</option>
        </select>
        <label className="filter-check-chip">
          <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
          <span>In stock</span>
        </label>
      </div>

      {!query.trim() && (
        <div className="search-suggestions-bar">
          <span className="suggest-label">Try:</span>
          {POPULAR_SEARCHES.map((s) => (
            <button key={s} type="button" className="suggest-chip" onClick={() => setQuery(s)}>
              {s}
            </button>
          ))}
          {recentSearches.length > 0 && (
            <>
              <span className="suggest-label" style={{ marginLeft: "0.5rem" }}>Recent:</span>
              {recentSearches.slice(0, 3).map((s) => (
                <button key={s} type="button" className="suggest-chip recent" onClick={() => setQuery(s)}>
                  {s}
                </button>
              ))}
              <button type="button" className="text-button small" onClick={clearRecentSearches}>Clear</button>
            </>
          )}
        </div>
      )}

      {smartResult && !searching && (
        <div className="search-meta">
          {smartResult.interpreted?.labels?.length > 0
            ? smartResult.interpreted.labels.map((label) => <span className="match-chip" key={label}>{label}</span>)
            : smartResult.interpreted?.category && <span className="match-chip">{smartResult.interpreted.category}</span>}
          {smartResult.interpreted?.maxPrice !== null && (
            <span className="match-chip">Under ₹{smartResult.interpreted.maxPrice.toLocaleString("en-IN")}</span>
          )}
          {smartResult.interpreted?.minPrice !== null && (
            <span className="match-chip">Over ₹{smartResult.interpreted.minPrice.toLocaleString("en-IN")}</span>
          )}
          {smartResult.interpreted?.budgetIntent && (
            <span className="match-chip">{smartResult.interpreted.budgetIntent}</span>
          )}
          {!smartResult.interpreted?.category &&
            !smartResult.interpreted?.labels?.length &&
            smartResult.interpreted?.maxPrice === null &&
            smartResult.interpreted?.minPrice === null &&
            !smartResult.interpreted?.budgetIntent && (
              <span className="match-chip">{filtered.length} matching item{filtered.length === 1 ? "" : "s"}</span>
            )}
          {comparable.length > 1 && (
            <button
              type="button"
              className={smartResult.interpreted?.compareIntent ? "button compare-go" : "text-button"}
              onClick={() => { compareThese(comparable); navigate("/compare"); }}
            >
              Compare {comparable.length === filtered.length ? `these ${comparable.length}` : `the first ${comparable.length} ${comparable[0].familyName.toLowerCase()}`}
            </button>
          )}
          <button type="button" className="text-button" onClick={resetAll}>Clear</button>
        </div>
      )}

      {!smartResult && hasActiveFilters && (
        <div className="filter-meta">
          {category !== "All" && <span className="match-chip">{category}</span>}
          {family && <span className="match-chip">{items.find((p) => p.family === family)?.familyName || family}</span>}
          {budget && <span className="match-chip">Up to ₹{Number(budget).toLocaleString("en-IN")}</span>}
          {inStockOnly && <span className="match-chip">In stock</span>}
          <button type="button" className="text-button" onClick={resetAll}>Clear filters</button>
        </div>
      )}

      <h2 className="sr-only">Product catalog</h2>
      {loading || searching ? (
        <ProductSkeletonGrid count={6} />
      ) : filtered.length ? (
        <>
          <section ref={gridRef} className="product-grid">
            {filtered.slice(0, shown).map((product, idx) => (
              <ProductCard key={product.id} product={product} onQuickView={onQuickView} priority={idx < 3} />
            ))}
          </section>
          {filtered.length > shown && (
            <div className="show-more">
              <p>{shown} of {filtered.length} products</p>
              <button type="button" className="button-secondary" onClick={showMore}>
                Show {Math.min(PAGE_SIZE, filtered.length - shown)} more
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="empty-card">
          <div className="empty-icon-circle"><IconSearch size={24} /></div>
          <h3>No exact matches found{query ? ` for “${query}”` : ""}.</h3>
          <p>Try widening your budget, checking spelling, or exploring all categories.</p>
          {smartResult?.suggestions?.length > 0 && (
            <>
              <p className="suggest-label">You might consider</p>
              <div className="admin-links">
                {smartResult.suggestions.map((s) => (
                  <Link className="button-secondary" to={`/products/${s.id}`} key={s.id}>
                    {s.name} (₹{s.price.toLocaleString("en-IN")})
                  </Link>
                ))}
              </div>
            </>
          )}
          <button type="button" className="button" onClick={resetAll}>Clear filters</button>
        </div>
      )}
    </main>
  );
}

function Cart() {
  const { items, cartError, updateQuantity, remove, clear } = useCart();
  const toast = useToast();
  const { reduced } = useMotion();
  const listRef = useGridFlip(reduced);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return (
    <main className="page">
      {!items.length ? (
        <div className="empty-card">
          <div className="empty-icon-circle"><IconBag size={28} /></div>
          <h1>Your cart is empty</h1>
          <p>Add something you love and it will appear here.</p>
          <Link className="button" to="/products">
            Browse products <IconArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <>
          <h1>Your cart</h1>
          {cartError && <p className="form-error">{cartError}</p>}
          <div className="cart-layout">
            <div className="cart-list" ref={listRef}>
              {items.map((item) => {
                const img = getPrimaryImage(item);
                return (
                  <div className="cart-row" key={item.id} data-flip-id={item.id}>
                    <div className="cart-item-info">
                      <Link to={`/products/${item.id}`} className="cart-thumb">
                        {img ? <img src={img.url} alt={item.name} /> : <div className={`thumb-fallback ${getProductTone(item)}`} />}
                      </Link>
                      <div>
                        <Link to={`/products/${item.id}`} className="cart-item-title">{item.name}</Link>
                        <small className="product-cat">{item.category} · ₹{item.price.toLocaleString("en-IN")} each</small>
                      </div>
                    </div>
                    <span className="quantity">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        aria-label={`Decrease quantity for ${item.name}`}
                      >
                        -
                      </button>
                      <RollingNumber value={item.quantity} />
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        aria-label={`Increase quantity for ${item.name}`}
                      >
                        +
                      </button>
                    </span>
                    <strong><RollingNumber value={item.price * item.quantity} money /></strong>
                    <button
                      type="button"
                      onClick={() => {
                        remove(item.id);
                        toast.info(`Removed ${item.name} from cart`);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>

            <aside className="cart-summary-card">
              <h2>Order summary</h2>
              <div className="cart-total">
                <span>Subtotal</span>
                <strong><RollingNumber value={total} money /></strong>
              </div>
              <p className="drawer-note">Add a coupon at checkout. We confirm the final total there.</p>
              <Link className="button w-full" to="/checkout">
                Checkout <IconArrowRight size={16} />
              </Link>
              <button type="button" className="text-button" onClick={clear}>
                Clear cart
              </button>
            </aside>
          </div>
        </>
      )}
    </main>
  );
}

function Wishlist({ onQuickView }) {
  const { items, toggle } = useWishlist();
  const { add } = useCart();
  const toast = useToast();
  return (
    <main className="page">
      <h1>Wishlist</h1>
      {items.length ? (
        <section className="product-grid">
          {items.map((product) => (
            <div className="wishlist-tile-wrap" key={product.id}>
              <ProductCard product={product} reason="" onQuickView={onQuickView} />
              <div className="wishlist-actions-row">
                <button
                  type="button"
                  className="button-secondary flex-1"
                  onClick={() => {
                    add(product);
                    toggle(product);
                    toast.success(`Moved ${product.name} to cart`);
                  }}
                  disabled={Number.isFinite(product.stock) && product.stock < 1}
                >
                  Move to cart
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    toggle(product);
                    toast.info(`Removed ${product.name} from wishlist`);
                  }}
                  aria-label={`Remove ${product.name} from wishlist`}
                >
                  <IconTrash size={16} />
                </button>
              </div>
            </div>
          ))}
        </section>
      ) : (
        <div className="empty-card">
          <div className="empty-icon-circle"><IconHeart size={26} /></div>
          <h3>Nothing saved yet.</h3>
          <p>Tap the heart icon on any product to build your personal shortlist.</p>
          <Link className="button" to="/products">
            Explore products <IconArrowRight size={16} />
          </Link>
        </div>
      )}
    </main>
  );
}

function NotFound() {
  return (
    <main className="page empty-card">
      <h1>That page wandered off.</h1>
      <p>Let’s get you back to something useful.</p>
      <Link className="button" to="/">
        Return home <IconArrowRight size={16} />
      </Link>
    </main>
  );
}

function Checkout() {
  const { session } = useAuth();
  const { items, clear } = useCart();
  const toast = useToast();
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
  const paymentsEnabled = import.meta.env.VITE_ENABLE_PAYMENTS === "true";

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
      toast.success(`Coupon ${result.code} applied`);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message);
      toast.error(err.message);
    } finally {
      setApplyingCoupon(false);
    }
  }

  if (!session) {
    return (
      <main className="page empty-card">
        <h1>Sign in to continue.</h1>
        <p>Sign in so we can reserve stock and attach your order securely.</p>
        <Link className="button" to="/account">
          Go to account <IconArrowRight size={16} />
        </Link>
      </main>
    );
  }
  if (!items.length && !orderId && !pendingOrderId) {
    return (
      <main className="page empty-card">
        <h1>Your cart is empty.</h1>
        <Link className="button" to="/products">
          Browse products <IconArrowRight size={16} />
        </Link>
      </main>
    );
  }

  const shippingDone = Object.values(form).every((value) => String(value).trim());
  const step = orderId ? 3 : shippingDone ? 2 : 1;

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");

    try {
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
      window.scrollTo({ top: 0, behavior: "instant" });
      const okMsg = paymentsEnabled
        ? "Payment verified and order placed successfully."
        : "Order placed successfully.";
      setMessage(okMsg);
      toast.success(okMsg);
    } catch (error) {
      setMessage(error.message);
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page auth-page">
      <h1>Checkout</h1>

      <ol className="checkout-steps" aria-label="Checkout progress" style={{ "--progress": (step - 1) / 2 }}>
        {["Shipping", "Review and coupon", "Confirmation"].map((label, i) => (
          <li key={label} className={`step ${i + 1 <= step ? "active" : ""}`} aria-current={i + 1 === step ? "step" : undefined}>
            {label}
          </li>
        ))}
      </ol>

      {orderId ? (
        <div className="empty-card order-success-card">
          <div className="success-check-circle" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength="1" /></svg>
          </div>
          <p className="success-message">{message}</p>
          <p className="order-reference">
            Order reference: <strong>#{orderId.slice(-8)}</strong>
          </p>
          <div className="admin-links">
            <Link className="button" to={`/orders/${orderId}`}>
              View order <IconArrowRight size={16} />
            </Link>
            <Link className="button-secondary" to="/orders">
              View all orders
            </Link>
          </div>
        </div>
      ) : (
        <div className="checkout-grid">
          <form onSubmit={submit} className="checkout-form-card">
            <h2>Shipping details</h2>
            <label>
              Name
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} disabled={Boolean(pendingOrderId)} required />
            </label>
            <label>
              Address
              <input value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} disabled={Boolean(pendingOrderId)} required />
            </label>
            <div className="form-row-2">
              <label>
                City
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} disabled={Boolean(pendingOrderId)} required />
              </label>
              <label>
                State
                <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} disabled={Boolean(pendingOrderId)} required />
              </label>
            </div>
            <label>
              Postal code
              <input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} disabled={Boolean(pendingOrderId)} required />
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

            {!paymentsEnabled && (
              <p className="demo-notice-box">
                Demo storefront: online payments are currently disabled. Orders are recorded as Cash on Delivery (no real money is charged and no physical products are shipped).
              </p>
            )}
            {message && <p className="form-error">{message}</p>}
            <button className="button w-full" type="submit" disabled={saving}>
              {saving
                ? "Processing…"
                : pendingOrderId
                  ? "Retry payment"
                  : paymentsEnabled
                    ? "Pay & place order"
                    : "Place order"}
            </button>
            {pendingOrderId && (
              <Link className="text-button" to={`/orders/${pendingOrderId}`}>
                View pending order #{pendingOrderId.slice(-8)}
              </Link>
            )}
          </form>

          <aside className="checkout-review-card">
            <h2>In your order ({items.length})</h2>
            <div className="checkout-items-list">
              {items.map((item) => {
                const img = getPrimaryImage(item);
                return (
                  <div className="checkout-item-row" key={item.id}>
                    {img && <img src={img.url} alt={item.name} className="checkout-thumb" />}
                    <div>
                      <strong>{item.name}</strong>
                      <small>Qty {item.quantity}</small>
                    </div>
                    <span>₹{(item.price * item.quantity).toLocaleString("en-IN")}</span>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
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
      <main className="page empty-card">
        <h1>Sign in to view orders.</h1>
        <Link className="button" to="/account">
          Go to account <IconArrowRight size={16} />
        </Link>
      </main>
    );
  }

  const visibleOrders =
    statusFilter === "all" ? orders : orders.filter((order) => order.status === statusFilter);

  return (
    <main className="page">
      <h1>Orders</h1>
      {loading && <p className="lede">Loading orders…</p>}
      {error && <p className="form-error">{error}</p>}
      {!loading && !error && !orders.length && (
        <div className="empty-card">
          <h3>No orders yet.</h3>
          <p>Your completed orders will appear here.</p>
          <Link className="button" to="/products">Start shopping</Link>
        </div>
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
          <Link className="cart-row order-history-row" to={`/orders/${order._id}`} key={order._id}>
            <span>
              <strong>#{order._id.slice(-6)}</strong> · {new Date(order.createdAt).toLocaleDateString()}
            </span>
            <strong>₹{order.total.toLocaleString("en-IN")}</strong>
            <span className={`status-pill status-${order.status}`}>{order.status}</span>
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
      <main className="page empty-card">
        <p className="eyebrow">Admin</p>
        <h1>Admin access required.</h1>
        <Link className="button" to="/">Back home <IconArrowRight size={16} /></Link>
      </main>
    );
  }

  return (
    <div className="admin-shell">
      <AdminSidebar />
      <main className="page auth-page">
        <p className="eyebrow">Catalog management</p>
        <h1>Add a product</h1>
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
          <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <label>Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required /></label>
          <label>Price<input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></label>
          <label>Stock<input type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required /></label>
          <label>Description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          {message && (
            <p className={message.includes("successfully") ? "success-message" : "form-error"}>{message}</p>
          )}
          <button className="button" type="submit" disabled={saving}>
            {saving ? "Creating…" : "Create product"} <IconArrowRight size={16} />
          </button>
        </form>
      </main>
    </div>
  );
}

function Account() {
  const { session, signIn, signUp, signOut } = useAuth();
  const toast = useToast();
  const [registering, setRegistering] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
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
        <div className="profile-header-card">
          <div className="profile-avatar-lg">{session.user.name?.[0]?.toUpperCase() || "A"}</div>
          <div>
            <h1>Hello, {session.user.name}.</h1>
            <p className="lede" style={{ marginBottom: 0 }}>
              {session.user.email}{session.user.authProvider === "google" && ", signed in with Google"}{session.user.role === "admin" && " (administrator)"}
            </p>
          </div>
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              signOut();
              toast.info("Signed out");
              navigate("/");
            }}
          >
            Sign out
          </button>
        </div>

        <div className="profile-quick-grid">
          <Link className="profile-quick-card" to="/orders"><strong>Orders</strong><span>Track history & download PDF summaries</span></Link>
          <Link className="profile-quick-card" to="/wishlist"><strong>Wishlist</strong><span>View & move saved essentials</span></Link>
          <Link className="profile-quick-card" to="/compare"><strong>Compare</strong><span>Side-by-side spec comparisons</span></Link>
          {session.user.role === "admin" && (
            <Link className="profile-quick-card admin" to="/admin/analytics"><strong>Admin Suite</strong><span>Analytics, catalog, coupons & moderation</span></Link>
          )}
        </div>

        <section className="account-section">
          <div className="section-head">
            <div>
              <h2>My reviews ({myReviews.length})</h2>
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
    <main className="page auth-split-page">
      <div className="auth-split-grid">
        <div className="auth-visual-panel">
          <img src={HERO_IMAGE} alt="Shopwise+ studio lifestyle collection" loading="lazy" />
          <div className="auth-visual-overlay">
            <h2>One account for orders, saved items and reviews.</h2>
            <p>Your cart follows you to any device you sign in on.</p>
          </div>
        </div>

        <div className="auth-form-panel auth-page">
          <h1>{registering ? "Create your account." : "Welcome back."}</h1>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (saving) return;
              setSaving(true);
              setError("");
              try {
                if (registering) {
                  await signUp(form);
                  toast.success("Account created successfully");
                } else {
                  await signIn({ email: form.email, password: form.password });
                  toast.success("Welcome back");
                }
              } catch (err) {
                setError(err.message);
                toast.error(err.message);
              } finally {
                setSaving(false);
              }
            }}
          >
            {registering && (
              <label>
                Name
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </label>
            )}
            <label>
              Email
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </label>
            <div className="form-field">
              <label htmlFor="auth-password">Password</label>
              <div className="password-input-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  minLength="8"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                </button>
              </div>
            </div>
            {error && <p className="form-error">{error}</p>}
            <button className="button w-full" type="submit" disabled={saving}>
              {saving ? "Please wait…" : registering ? "Create account" : "Sign in"} <IconArrowRight size={16} />
            </button>
          </form>

          <div className="oauth-box">
            <button type="button" className="oauth-btn" disabled={!providers.googleEnabled}>
              Continue with Google {!providers.googleEnabled && "(not configured)"}
            </button>
            {!providers.googleEnabled && (
              <p className="order-reference oauth-note">
                Google sign-in is not available on this site yet. Use your email instead.
              </p>
            )}
          </div>

          <div className="auth-switch-links">
            <button
              type="button"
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
          </div>
        </div>
      </div>
    </main>
  );
}

export default function App() {
  const [chatOpen, setChatOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  return (
    <Layout chatOpen={chatOpen} setChatOpen={setChatOpen}>
      <Suspense fallback={<main className="page empty"><p className="lede">Loading page…</p></main>}>
        <Routes>
          <Route path="/" element={<Home onOpenChat={() => setChatOpen(true)} onQuickView={setQuickViewProduct} />} />
          <Route path="/products" element={<Products onQuickView={setQuickViewProduct} />} />
          <Route path="/products/:id" element={<ProductDetailsPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/wishlist" element={<Wishlist onQuickView={setQuickViewProduct} />} />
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
      <QuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
    </Layout>
  );
}
