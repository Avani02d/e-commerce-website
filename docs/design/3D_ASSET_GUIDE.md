# 3D assets

Six products have a 3D model. The others use images. There are no exploded views or internal parts, because there is no accurate source for them. Fabric products, backpacks and shoes stay with images, which look better.

| Product | File | Can be operated |
|---|---|---|
| Studio Wireless Headphones (also on the homepage) | `buildHeadphones.js` | |
| Ceramic Pour-Over Mug | `buildMug.js` | |
| Insulated Travel Tumbler | `buildTumbler.js` | Lid opens and closes |
| Minimal Desk Lamp | `buildLamp.js` | Light, shade angle |
| Palm Bluetooth Speaker | `buildSpeaker.js` | |
| Pocket Wireless Earbuds | `buildEarbuds.js` | Case opens and closes |

Parts that no image shows stay plain or are left out: the back of the speaker has no details, and the earbuds stay in their case because no image shows it empty.

## Models

Each file in `client/src/components/three/` builds its product in code from the product images. There is no model file to download and nothing third-party to license. The viewer says "3D illustration based on the product images".

- `steps({ detail })` builds the product in small steps and returns a group with one mesh per material plus a contact shadow. Parts that move stay separate; `userData.set(part, 0..1)` moves them.
- `shared.js` holds what all models use: textures, turned shapes, shadow, merging, `disposeObject`.
- `models.js` lists every model with its camera limits, hotspots and movable parts. Hotspot texts come from the product's features in the catalog. `needs` names a part to switch on first: the ear tips open the case.

**To add a model:** write the build file, add it to `models.js`, and add its key to `WITH_MODEL` in `utils/productMedia.js`. The catalog browser suite then tests it automatically.

| Detail | Used on | Drawing cost |
|---|---|---|
| `high` | Mouse and trackpad devices | One draw call per material, plus the shadow pass |
| `low` | Touch devices | About half the triangles; no shadow map in use |

Measured numbers are in [the performance report](../reports/PREMIUM_MOTION_REPORT.md).

## Light

`studio.js` holds one photo set used everywhere: soft boxes for reflections, one key light with a soft shadow, one fill. `setMood(0..1)` lowers the lights for dark mode.

## Scenes

| File | Role |
|---|---|
| `prepareProduct.js` | Sets up renderer, lights and model in short steps for both 3D views; handles leaving halfway; times frames |
| `createStageScene.js` | Homepage scene. Draws a plain `state` object, nothing else |
| `StageScene.jsx` | GSAP timelines that move `state` for the entrance and the story |
| `ProductModelViewer.jsx` | Product page viewer |
| `SceneFallback.jsx` | Image shown when WebGL is missing |

## Image to 3D

`studio-wireless-headphones-cutout.webp` is the catalog image with its background removed. It is the first thing visitors see. The model starts in the same pose and size, the two cross-fade, then the model turns.

## Rules

- One WebGL canvas per page. It is created when needed and destroyed when leaving.
- Draw only when something changes. Stop when off screen or in a background tab.
- Load after the page has finished loading, or on the first scroll or pointer move.
- On `webglcontextlost`, go back to the image.
- Never build everything in one go. `prepareProduct` gives the page a turn at least every 10 ms or so, and shaders compile in parallel.
- The homepage times hidden frames first. Above 50 ms it lowers quality; if that is not enough, the image stays for the session.
- Register every resource in `cleanups` as soon as it exists. The clean-up test in `e2e/motion.e2e.mjs` counts what is left behind.
