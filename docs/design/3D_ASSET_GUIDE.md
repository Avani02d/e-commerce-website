# Shopwise+ — 3D Asset Pipeline & Architecture

## 1. Selected Stack

- **Three.js** (`client/package.json`) directly wrapped in minimal React lifecycle components — zero React 19 peer-dependency friction and zero redundant animation libraries (no GSAP/Framer/R3F duplication).
- **Procedural Studio IBL:** `RoomEnvironment` + `PMREMGenerator` (zero external HDR network downloads).
- **Baked Contact Shadow:** Procedural radial `CanvasTexture` plane (zero expensive realtime PCF shadow passes).
- **Procedural Leather Micro-Grain:** Deterministic `256×256` `CanvasTexture` bump map (zero external texture downloads).

## 2. Verified 3D Model (`Studio Wireless Headphones`)

Built in [`client/src/components/three/buildHeadphones.js`](../../client/src/components/three/buildHeadphones.js) to faithfully match [`studio-wireless-headphones-1.webp`](../../client/public/images/products/studio-wireless-headphones-1.webp) and [`studio-wireless-headphones-2.webp`](../../client/public/images/products/studio-wireless-headphones-2.webp):

- Seamless leather-wrapped upper headband arch (`TubeGeometry` over `CatmullRomCurve3`)
- Flush brushed-gunmetal slider collars (`metalness: 0.86`, `roughness: 0.24`)
- Curved matte anodized outer arms & swivel hinge barrels (`metalness: 0.48`, `roughness: 0.38`)
- Flush fork yokes seated into the earcup housing
- Chamfered oval earcup shells (`LatheGeometry`, 64 radial segments — zero hard seam lines)
- Signature copper/terracotta accent ring (`#C26846`, `metalness: 0.88`, `roughness: 0.22`)
- Grained espresso leatherette cushions (`TorusGeometry`, bump-mapped `roughness: 0.76`)
- Acoustic inner scrim, mic pinhole, USB-C slot, and tactile power button

## 3. Code-Splitting & Bundle Impact

| Chunk | Size | Gzip | Loaded When |
|---|---:|---:|---|
| `index.js` (initial storefront) | `357.06 kB` | `106.91 kB` | Initial page load (`+1.13 kB` gzip vs. prior v3.0) |
| `ProductScene.js` | `3.77 kB` | `1.87 kB` | Lazy on Home route only |
| `ProductModelViewer.js` | `24.44 kB` | `6.17 kB` | Lazy when clicking **"3D view"** on Headphones page |
| `buildHeadphones.js` (incl. Three.js) | `572.33 kB` | `142.36 kB` | Async chunk — **0 bytes on `/products`, `/cart`, `/compare`, `/admin`** |

## 4. Fallbacks & Resource Disposal

- WebGL unavailable, `webglcontextlost`, or reduced-motion preference falls back seamlessly to static studio WebP photography (`SceneFallback.jsx`).
- Every unmount cancels `requestAnimationFrame`, disconnects `ResizeObserver` and `IntersectionObserver`, disposes `OrbitControls`, geometries, materials, textures, `envRT`, `pmrem`, and the `WebGLRenderer`.
- **Honest Scope Note:** Only **Studio Wireless Headphones** has a verified interactive 3D model (`hasVerified3DModel()` in `productMedia.js`). The other 5 products retain the multi-angle studio photography gallery rather than displaying fake or mismatched 3D placeholders.
