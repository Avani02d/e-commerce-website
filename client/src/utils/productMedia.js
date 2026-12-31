const LOCAL_PRODUCT_MEDIA = {
  "cloud knit sneakers": [
    { url: "/images/products/cloud-knit-sneakers-1.webp", alt: "Cloud Knit Sneakers — front studio view", isPrimary: true },
    { url: "/images/products/cloud-knit-sneakers-2.webp", alt: "Cloud Knit Sneakers — breathable knit and terracotta heel detail" }
  ],
  "everyday canvas tote": [
    { url: "/images/products/everyday-canvas-tote-1.webp", alt: "Everyday Canvas Tote — upright studio view", isPrimary: true },
    { url: "/images/products/everyday-canvas-tote-2.webp", alt: "Everyday Canvas Tote — styled on oak bench" }
  ],
  "minimal desk lamp": [
    { url: "/images/products/minimal-desk-lamp-1.webp", alt: "Minimal Desk Lamp — studio three-quarter view", isPrimary: true },
    { url: "/images/products/minimal-desk-lamp-2.webp", alt: "Minimal Desk Lamp — warm study desk lifestyle view" }
  ],
  "studio wireless headphones": [
    { url: "/images/products/studio-wireless-headphones-1.webp", alt: "Studio Wireless Headphones — studio hero view", isPrimary: true },
    { url: "/images/products/studio-wireless-headphones-2.webp", alt: "Studio Wireless Headphones — plush ear cushion and accent ring detail" }
  ],
  "compact laptop sleeve": [
    { url: "/images/products/compact-laptop-sleeve-1.webp", alt: "Compact Laptop Sleeve — studio front view", isPrimary: true },
    { url: "/images/products/compact-laptop-sleeve-2.webp", alt: "Compact Laptop Sleeve — padded interior lining and pull tab detail" }
  ],
  "ceramic pour-over mug": [
    { url: "/images/products/ceramic-pour-over-mug-1.webp", alt: "Ceramic Pour-Over Mug — studio hero view", isPrimary: true },
    { url: "/images/products/ceramic-pour-over-mug-2.webp", alt: "Ceramic Pour-Over Mug — speckled matte glaze and clay rim close-up" }
  ]
};

export const HERO_IMAGE = "/images/products/hero-editorial.webp";

export const CATEGORY_IMAGES = {
  Footwear: "/images/products/cloud-knit-sneakers-2.webp",
  Accessories: "/images/products/everyday-canvas-tote-2.webp",
  Home: "/images/products/minimal-desk-lamp-2.webp",
  Electronics: "/images/products/studio-wireless-headphones-2.webp"
};

/**
 * Resolves a product's complete image gallery while preserving DB-uploaded images
 * as highest priority and falling back seamlessly to the bundled AI-generated WebP images.
 */
export function getProductGallery(product) {
  if (!product) return [];
  if (Array.isArray(product.images) && product.images.length > 0) {
    return product.images.map((img, idx) => ({
      url: img.url,
      alt: img.alt || `${product.name} image ${idx + 1}`,
      _id: img._id || `${product.id || product._id}-${idx}`,
      isPrimary: Boolean(img.isPrimary),
      widths: img.widths
    }));
  }
  if (product.image) {
    return [{ url: product.image, alt: product.name, _id: "primary", isPrimary: true }];
  }
  const key = String(product.name || "").trim().toLowerCase();
  return LOCAL_PRODUCT_MEDIA[key] || [];
}

/** src, srcSet and sizes for an image that exists in several widths; just src for the others. */
export function responsiveImage(img, sizes) {
  if (!img?.widths?.length || !/-\d+\.webp$/.test(img.url)) return { src: img?.url };
  return { src: img.url, srcSet: img.widths.map((w) => `${img.url.replace(/-\d+\.webp$/, `-${w}.webp`)} ${w}w`).join(", "), sizes };
}

/** A catalog product whose pictures are still being made. Only local and preview shops show these. */
export function isWaitingForImages(product) {
  return Boolean(product?.catalogKey) && getProductGallery(product).length === 0;
}

/** One product per family, those with pictures first, so the homepage shows the range. */
export function pickFeatured(items, count) {
  const ready = items.filter((p) => !isWaitingForImages(p));
  const seen = new Set();
  const first = ready.filter((p) => {
    const family = p.family || p.id;
    return seen.has(family) ? false : seen.add(family);
  });
  return [...new Set([...first, ...ready, ...items])].slice(0, count);
}

/** Four products of different kinds with pictures, without the one that already fills the hero. */
export function pickShowcase(items, hero) {
  const kinds = new Set([hero?.family || hero?.id]);
  // Products that can also be opened in 3D come first, also before a newer product of the same kind.
  const ordered = [...items.filter(modelKeyOf), ...items.filter((p) => !modelKeyOf(p))];
  return ordered.filter((p) => {
    const kind = p.family || p.id;
    if (p.id === hero?.id || isWaitingForImages(p) || !getPrimaryImage(p) || kinds.has(kind)) return false;
    kinds.add(kind);
    return true;
  }).slice(0, 4);
}

export function getPrimaryImage(product) {
  const gallery = getProductGallery(product);
  const primary = gallery.find((img) => img.isPrimary);
  return primary || gallery[0] || null;
}

export function getSecondaryImage(product) {
  const gallery = getProductGallery(product);
  if (gallery.length < 2) return null;
  const primary = getPrimaryImage(product);
  return gallery.find((img) => img.url !== primary?.url) || gallery[1] || null;
}

/** Products with a 3D model, by catalog key. Products stored before v4.1.0 have no key yet, so the name works too. */
const WITH_MODEL = {
  "studio-wireless-headphones": "studio wireless headphones",
  "pocket-wireless-earbuds": "pocket wireless earbuds",
  "palm-bluetooth-speaker": "palm bluetooth speaker",
  "ceramic-pour-over-mug": "ceramic pour-over mug",
  "insulated-travel-tumbler": "insulated travel tumbler",
  "minimal-desk-lamp": "minimal desk lamp"
};

/** Which 3D model belongs to this product, or "" when there is none. */
export function modelKeyOf(product) {
  if (product?.catalogKey) return product.catalogKey in WITH_MODEL ? product.catalogKey : "";
  const name = String(product?.name || "").trim().toLowerCase();
  return Object.keys(WITH_MODEL).find((key) => WITH_MODEL[key] === name) || "";
}

export function getProductTone(product) {
  if (product?.tone) return product.tone;
  const cat = (product?.category || "").toLowerCase();
  if (cat.includes("foot") || cat.includes("shoe") || cat.includes("elec") || cat.includes("audio")) return "violet";
  if (cat.includes("access") || cat.includes("bag") || cat.includes("tote") || cat.includes("sleeve")) return "sunset";
  return "ocean";
}
