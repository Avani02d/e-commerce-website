import { priceLabel } from "../../utils/variants.js";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getPrimaryImage, modelKeyOf, responsiveImage } from "../../utils/productMedia.js";
import { IconChevronLeft, IconChevronRight } from "../common/Icons.jsx";

const SIZES = "(min-width: 1200px) 640px, (min-width: 768px) 52vw, 92vw";
const SWIPE = 48;

/** Resolves when the picture can be painted, or after a short limit so a click is never held up. */
function ready(product) {
  const img = new Image();
  const { src, srcSet, sizes } = responsiveImage(getPrimaryImage(product), SIZES);
  if (sizes) img.sizes = sizes;
  if (srcSet) img.srcset = srcSet;
  img.src = src;
  return Promise.race([img.decode().catch(() => {}), new Promise((done) => { setTimeout(done, 350); })]);
}

/** Four products, one large picture at a time. Only the visitor changes it. */
export default function Showcase({ products }) {
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState({ from: "", dir: undefined });
  const wanted = useRef(0);
  const photoRef = useRef(null);
  const swipeX = useRef(null);

  async function show(next, dir) {
    const goal = (next + products.length) % products.length;
    if (goal === wanted.current) return;
    wanted.current = goal;
    await ready(products[goal]);
    if (wanted.current !== goal) return; // a later click won
    setTurn({ from: photoRef.current?.currentSrc || "", dir });
    setIndex(goal);
  }
  const previous = () => show(wanted.current - 1, "prev");
  const next = () => show(wanted.current + 1, "next");

  function onTouchEnd(event) {
    const moved = event.changedTouches[0].clientX - swipeX.current;
    if (swipeX.current !== null && Math.abs(moved) > SWIPE) (moved < 0 ? next : previous)();
    swipeX.current = null;
  }

  const product = products[index] || products[0];
  const image = getPrimaryImage(product);
  return (
    <section className="home-section showcase" aria-labelledby="showcase-title">
      <div
        className="showcase-photo"
        style={turn.from ? { backgroundImage: `url("${turn.from}")` } : undefined}
        onTouchStart={(event) => { swipeX.current = event.touches[0].clientX; }}
        onTouchEnd={onTouchEnd}
      >
        <img ref={photoRef} key={product.id} data-turn={turn.dir} {...responsiveImage(image, SIZES)} alt={image.alt || product.name} width="800" height="800" loading="lazy" decoding="async" />
      </div>
      <div className="showcase-copy">
        <h2 id="showcase-title">From the catalog</h2>
        <div aria-live="polite">
          <div className="showcase-product" key={product.id} data-turn={turn.dir && "copy"}>
            <h3>{product.name}</h3>
            <p>{product.shortDescription || product.description}</p>
            <div className="showcase-links">
              <strong>{priceLabel(product)}</strong>
              <Link to={`/products/${product.id}`}>View product</Link>
              {modelKeyOf(product) && <Link to={`/products/${product.id}?view=3d`}>Open in 3D</Link>}
            </div>
        </div>
        </div>
        <div className="showcase-nav" role="group" aria-label="Choose a product">
          <button type="button" onClick={previous} aria-label="Previous product"><IconChevronLeft size={18} /></button>
          <div className="showcase-dots">
            {products.map((item, i) => (
              <button key={item.id} type="button" aria-label={`Show ${item.name}`} aria-current={i === index} onClick={() => show(i, i > index ? "next" : "prev")} />
            ))}
          </div>
          <button type="button" onClick={next} aria-label="Next product"><IconChevronRight size={18} /></button>
        </div>
      </div>
    </section>
  );
}
