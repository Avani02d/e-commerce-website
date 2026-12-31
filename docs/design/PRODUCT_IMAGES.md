# Shopwise+ — Product Images

> **These are AI-generated images, not photographs of real products.** The products are fictional. New images for v4.1.0 are prepared in [`assets/product-images/`](../../assets/product-images/PROMPTS-PILOT.md).

## New images for v4.1.0

26 new products with three images each: studio, detail, lifestyle. 33 of 78 are ready.

| Part | Products | State |
|---|---|---|
| Pilot | Insulated Travel Tumbler, Commuter Backpack, Trail Grip Sneakers | Imported, approved as the standard |
| [Batch 1](../../assets/product-images/PROMPTS-BATCH-1.md) to [4](../../assets/product-images/PROMPTS-BATCH-4.md) | The other 23 | Batch 2 is imported (six products), and from batch 1 the Palm Bluetooth Speaker and Pocket Wireless Earbuds. The rest: prompts ready |

**Standard:** product 70 to 75% of the picture along its longer side, neutral grey-white background without a tint, soft light from the upper left, natural shadow, square, at least 1024 px, no writing or logos.

**Steps:** make the images with the prompts, save them in `assets/product-images/incoming/`, run `npm run images:import`, look at every picture, then add `-- --apply`. The tool writes 480, 800 and 1024 px WebP files, marks them as AI-generated and updates `server/data/productImages.json`. A product stays out of the live shop until all three images exist.

---

The rest of this page describes the images of the first six products.

**Branch:** `feature/premium-frontend-redesign`  
**Storage:** Local bundled static assets under `client/public/images/products/` (zero paid Cloudinary/CDN costs)  
**Format:** Optimized WebP (`quality=82`, `method=6`, `LANCZOS` resampling via Pillow `12.3.0`)

---

## 1. AI-Generated Images, Optimized (`490.5 KB` Total)

All images were made with an AI image service as watermark-free, logo-free pictures in a studio style matching Shopwise+'s warm editorial aesthetic (`#FAF9F6` off-white studio backdrops, oak/travertine surfaces, subtle terracotta accents). **Zero copyrighted marketplace stock images were used.**

| File | Dimensions | Size | Role |
|---|---|---:|---|
| `hero-editorial.webp` | `1200 × 900` | `72.2 KB` | Homepage hero editorial & split-screen auth backdrop |
| `cloud-knit-sneakers-1.webp` | `800 × 800` | `37.9 KB` | Cloud Knit Sneakers — studio hero |
| `cloud-knit-sneakers-2.webp` | `800 × 800` | `62.3 KB` | Cloud Knit Sneakers — knit texture & terracotta heel detail |
| `everyday-canvas-tote-1.webp` | `800 × 800` | `20.6 KB` | Everyday Canvas Tote — studio hero |
| `everyday-canvas-tote-2.webp` | `800 × 800` | `46.3 KB` | Everyday Canvas Tote — oak bench lifestyle |
| `minimal-desk-lamp-1.webp` | `800 × 800` | `9.7 KB` | Minimal Desk Lamp — studio hero |
| `minimal-desk-lamp-2.webp` | `800 × 800` | `27.3 KB` | Minimal Desk Lamp — study desk lifestyle |
| `studio-wireless-headphones-1.webp` | `800 × 800` | `16.9 KB` | Studio Wireless Headphones — studio hero |
| `studio-wireless-headphones-2.webp` | `800 × 800` | `29.1 KB` | Studio Wireless Headphones — cushion & accent ring detail |
| `compact-laptop-sleeve-1.webp` | `800 × 800` | `59.1 KB` | Compact Laptop Sleeve — studio hero |
| `compact-laptop-sleeve-2.webp` | `800 × 800` | `78.2 KB` | Compact Laptop Sleeve — padded interior lining & pull tab detail |
| `ceramic-pour-over-mug-1.webp` | `800 × 800` | `11.5 KB` | Ceramic Pour-Over Mug — studio hero |
| `ceramic-pour-over-mug-2.webp` | `800 × 800` | `19.4 KB` | Ceramic Pour-Over Mug — clean macro crop of studio glaze & handle |

**Total bundle weight:** `490.5 KB` across `13` WebP files (`9.7 KB – 78.2 KB` each — well below the `80–200 KB` target!).

## 2. Honest Note on Shot Count
The target brief asked for 3–5 angles per product. During generation, the image-generation API returned `RESOURCE_EXHAUSTED` (HTTP 429) / `UNAVAILABLE` (HTTP 503) quota caps on the additional 3rd angles after successfully producing **12 distinct AI-generated images** (`hero` + `primary` for all 6 products + `2nd distinct angle/lifestyle` for 5 of 6 products). Per quota policy, errors were not retried; a clean macro crop of the original mug image completes `ceramic-pour-over-mug-2.webp`. **Zero broken URLs exist.** Additional 3rd/4th lifestyle angles can be added seamlessly later once generation quota resets.

## 3. Safe, Idempotent Database Migration
- Script: [`server/scripts/attachProductImages.js`](../../server/scripts/attachProductImages.js)
- Updates **only** `image` and `images` fields for the 6 seeded products.
- Skips products with custom admin-uploaded assets (`assetId` not starting with `static:`).
- Never modifies `_id`, `price`, `stock`, `reviews`, or `orders`.
- [`client/src/utils/productMedia.js`](../../client/src/utils/productMedia.js) resolves DB-uploaded `images[]` first and falls back transparently to bundled WebP assets so Preview & local dev display all product images without touching production records.
