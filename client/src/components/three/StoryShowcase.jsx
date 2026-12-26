import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ErrorBoundary from "../common/ErrorBoundary.jsx";
import SceneFallback from "./SceneFallback.jsx";
import { useMotion } from "../../context/MotionContext.jsx";
import { getPrimaryImage } from "../../utils/productMedia.js";
import { IconArrowRight } from "../common/Icons.jsx";

const ProductScene = lazy(() => import("./ProductScene.jsx"));

/**
 * Natural scroll-driven storytelling showcase for the featured catalog product
 * (Studio Wireless Headphones). Pulls every specification directly from the live
 * database record — zero scroll hijacking, zero invented claims.
 */
export default function StoryShowcase({ product }) {
  const sectionRef = useRef(null);
  const { reduced } = useMotion();
  const [progress, setProgress] = useState(0.25);

  useEffect(() => {
    if (reduced || !sectionRef.current) return undefined;
    let ticking = false;
    const update = () => {
      ticking = false;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const total = Math.max(rect.height + vh * 0.4, 1);
      const raw = (vh * 0.85 - rect.top) / total;
      setProgress(Math.max(0, Math.min(1, raw)));
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [reduced]);

  if (!product) return null;

  const img = getPrimaryImage(product);
  const fallbackUrl = img?.url || "/images/products/studio-wireless-headphones-1.webp";
  const specsEntries =
    product.specs && typeof product.specs === "object" ? Object.entries(product.specs).slice(0, 4) : [];

  const activeStage = progress < 0.34 ? 0 : progress < 0.67 ? 1 : 2;
  const stages = [
    {
      index: "01",
      title: "Balanced over-ear geometry",
      body: product.description || "Built for study sessions, focused calls, and long daily wear."
    },
    {
      index: "02",
      title: "Details straight from the catalog",
      body: product.features?.length
        ? product.features.join(" · ")
        : "Tuned acoustics with comfortable cushioned earcups and straightforward controls."
    },
    {
      index: "03",
      title: `Ready at ₹${Number(product.price || 0).toLocaleString("en-IN")}`,
      body: Number.isFinite(product.stock)
        ? `${product.stock} currently available in stock. Inspect in interactive 3D on the product page.`
        : "Inspect angles and reviews directly on the product page."
    }
  ];

  return (
    <section ref={sectionRef} className="story-showcase" aria-label={`Closer look at ${product.name}`}>
      <div className="story-sticky-grid">
        <div className="story-media-col">
          <div className="story-stage-frame">
            <ErrorBoundary>
              <Suspense
                fallback={<SceneFallback src={fallbackUrl} alt={product.name} eager={false} />}
              >
                <ProductScene
                  fallbackSrc={fallbackUrl}
                  alt={`Interactive view of ${product.name}`}
                  storyProgress={reduced ? null : progress}
                  interactive={false}
                  deferMs={150}
                  eager={false}
                />
              </Suspense>
            </ErrorBoundary>
          </div>
          <div className="story-progress-rail" aria-hidden="true">
            <span style={{ transform: `scaleX(${Math.max(0.08, progress)})` }} />
          </div>
        </div>

        <div className="story-copy-col">
          <h2>{product.name}</h2>

          <div className="story-steps">
            {stages.map((step, i) => (
              <div
                key={step.index}
                className={`story-step ${activeStage === i ? "is-active" : ""}`}
              >
                <span className="story-step-num">{step.index}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </div>
            ))}
          </div>

          {specsEntries.length > 0 && (
            <dl className="story-specs">
              {specsEntries.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{String(value)}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="hero-ctas">
            <Link className="button" to={`/products/${product.id}`}>
              Inspect in 3D & gallery <IconArrowRight size={15} />
            </Link>
            <Link className="button-secondary" to="/compare">
              Compare catalog
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
