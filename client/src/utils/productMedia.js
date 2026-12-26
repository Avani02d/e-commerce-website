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
 * as highest priority and falling back seamlessly to original bundled WebP studio photography.
 */
export function getProductGallery(product) {
  if (!product) return [];
  if (Array.isArray(product.images) && product.images.length > 0) {
    return product.images.map((img, idx) => ({
      url: img.url,
      alt: img.alt || `${product.name} image ${idx + 1}`,
      _id: img._id || `${product.id || product._id}-${idx}`,
      isPrimary: Boolean(img.isPrimary)
    }));
  }
  if (product.image) {
    return [{ url: product.image, alt: product.name, _id: "primary", isPrimary: true }];
  }
  const key = String(product.name || "").trim().toLowerCase();
  return LOCAL_PRODUCT_MEDIA[key] || [];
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

export function hasVerified3DModel(product) {
  return String(product?.name || "").trim().toLowerCase() === "studio wireless headphones";
}

export function getProductTone(product) {
  if (product?.tone) return product.tone;
  const cat = (product?.category || "").toLowerCase();
  if (cat.includes("foot") || cat.includes("shoe") || cat.includes("elec") || cat.includes("audio")) return "violet";
  if (cat.includes("access") || cat.includes("bag") || cat.includes("tote") || cat.includes("sleeve")) return "sunset";
  return "ocean";
}
