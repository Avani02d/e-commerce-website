import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ErrorBoundary from "../common/ErrorBoundary.jsx";
import useMediaQuery from "../../hooks/useMediaQuery.js";
import { useCart } from "../../context/CartContext.jsx";
import { hasOptions, priceLabel } from "../../utils/variants.js";
import { useMotion } from "../../context/MotionContext.jsx";
import { useTheme } from "../../context/ThemeContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { canShowStage3d, STORY_QUERY } from "../../utils/device.js";
import { flyToCart } from "../../utils/motion.js";

const StageScene = lazy(() => import("../three/StageScene.jsx"));
const CUTOUT = "/images/products/studio-wireless-headphones-cutout.webp";
const DETAIL = "/images/products/studio-wireless-headphones-2.webp";

/** Start loading 3D once the page has painted and gone quiet, or as soon as the visitor scrolls or points. */
function useQuietStart(enabled) {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!enabled || started) return undefined;
    let idle = 0;
    let timer = 0;
    const start = () => setStarted(true);
    const queue = () => {
      timer = window.setTimeout(() => {
        if (window.requestIdleCallback) idle = window.requestIdleCallback(start, { timeout: 1500 });
        else start();
      }, 350);
    };
    if (document.readyState === "complete") queue();
    else window.addEventListener("load", queue, { once: true });
    window.addEventListener("scroll", start, { once: true, passive: true });
    window.addEventListener("pointermove", start, { once: true, passive: true });
    return () => {
      window.clearTimeout(timer);
      if (idle) window.cancelIdleCallback?.(idle);
      window.removeEventListener("load", queue);
      window.removeEventListener("scroll", start);
      window.removeEventListener("pointermove", start);
    };
  }, [enabled, started]);
  return enabled && started;
}

export default function HomeStage({ product, loading }) {
  const { reduced } = useMotion();
  const { dark } = useTheme();
  const { add } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const stageRef = useRef(null);
  const photoRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const wideAndPrecise = useMediaQuery(STORY_QUERY);
  const largeEnough = useMediaQuery("(min-width: 768px)");
  const can3d = largeEnough && !reduced && !failed && canShowStage3d();
  const story = can3d && wideAndPrecise;
  const show3d = useQuietStart(can3d);

  const price = product ? priceLabel(product) : "";
  const stock = Number.isFinite(product?.stock) ? product.stock : null;
  const soldOut = stock !== null && stock < 1;
  const productPath = product ? `/products/${product.id}` : "/products";
  const hasMicrophone = Boolean(product?.features?.some((f) => /microphone/i.test(f)));

  function addToCart() {
    if (!product || soldOut) return;
    if (hasOptions(product)) return navigate(productPath);
    add(product);
    flyToCart(photoRef.current);
    toast.success(`Added ${product.name} to cart`);
  }

  function skip(event) {
    event.preventDefault();
    const goal = document.getElementById("selected-goods");
    goal?.scrollIntoView({ behavior: "instant", block: "start" });
    goal?.focus({ preventScroll: true });
  }

  /** Keyboard focus can reach a panel that is scrolled out of the story, so bring that scene on. */
  function showScene(edge) {
    if (!story || !stageRef.current) return;
    const { top, height } = stageRef.current.getBoundingClientRect();
    const start = window.scrollY + top;
    const end = start + height - window.innerHeight;
    const far = edge === "start" ? window.scrollY > start + window.innerHeight * 0.1 : window.scrollY < end - window.innerHeight * 0.1;
    if (far) window.scrollTo({ top: edge === "start" ? 0 : end, behavior: "instant" });
  }

  return (
    <section
      ref={stageRef}
      className="stage"
      data-story={story ? "on" : "off"}
      data-scene={ready && show3d ? "model" : "photo"}
      aria-label="Studio Wireless Headphones"
    >
      <div className="stage-view">
        <div className="stage-hero">
          {show3d && (
            <ErrorBoundary fallback={null} onError={() => setFailed(true)}>
              <Suspense fallback={null}>
                <StageScene
                  stageRef={stageRef}
                  photoRef={photoRef}
                  story={story}
                  dark={dark}
                  onReady={() => setReady(true)}
                  onLost={() => {
                    setReady(false);
                    setFailed(true);
                  }}
                />
              </Suspense>
            </ErrorBoundary>
          )}
          <div className="hero" data-panel="hero" onFocus={() => showScene("start")}>
            <h1>Headphones for studying and calls.</h1>
            <p className="hero-copy">Over-ear and wireless, for focused studying and work-from-home calls.</p>
            <p className="hero-price" aria-busy={loading}>
              {product ? (
                <>
                  <strong>{price}</strong>
                  <Link to={productPath}>{product.name}</Link>
                </>
              ) : (
                <span aria-hidden="true">&nbsp;</span>
              )}
            </p>
            <div className="hero-ctas">
              <Link className="button" to="/products">Browse products</Link>
              <button type="button" className="button-secondary" onClick={addToCart} disabled={!product || soldOut}>
                {soldOut ? "Sold out" : "Add to cart"}
              </button>
            </div>
          </div>
          <div className="stage-photo">
            <img
              ref={photoRef}
              src={CUTOUT}
              alt="Studio Wireless Headphones in graphite with espresso cushions and a thin copper seam"
              width="800"
              height="800"
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
          </div>
        </div>

        <div className="stage-beats">
          <div className="beat" data-panel="cushion">
            <h2>Cushions that go around the ear</h2>
            <p>Deep, soft-grained ovals with an over-ear cushioned fit.</p>
          </div>
          {!story && (
            <img className="beat-photo" src={DETAIL} alt="Close view of the ear cushion, copper seam and brushed cup" width="800" height="800" loading="lazy" decoding="async" />
          )}
          <div className="beat" data-panel="band">
            <h2>Padded the whole way over</h2>
            <p>The crown is cushioned from one collar to the other.</p>
          </div>
          <div className="beat" data-panel="mic">
            <h2>{hasMicrophone ? "A microphone in the cup" : "Wireless over Bluetooth"}</h2>
            <p>{hasMicrophone ? "Built in for calls, so there is no boom arm in the way." : "Connects without a cable."}</p>
          </div>
          <div className="beat beat-buy" data-panel="buy" onFocus={() => showScene("end")}>
            <h2>{product?.name || "Studio Wireless Headphones"}</h2>
            <p className="beat-price">
              <strong>{price}</strong>
              {stock !== null && <span>{soldOut ? "Sold out" : `${stock} in stock`}</span>}
            </p>
            <div className="hero-ctas">
              <button type="button" className="button" onClick={addToCart} disabled={!product || soldOut}>
                {soldOut ? "Sold out" : "Add to cart"}
              </button>
              <Link className="button-secondary" to={product ? `${productPath}?view=3d` : productPath}>Turn it in 3D</Link>
            </div>
          </div>
        </div>

        {story && (
          <a className="stage-skip" href="#selected-goods" onClick={skip}>
            Skip to products
          </a>
        )}
      </div>
    </section>
  );
}
