# 3D assets

Only **Studio Wireless Headphones** has a 3D model. The other products use photographs. There are no exploded views or internal parts, because there is no accurate source for them.

## Model

`client/src/components/three/buildHeadphones.js` builds the headphones in code from the two product photographs. There is no model file to download and nothing third-party to license.

`headphoneSteps({ detail })` builds the product in small steps and returns one mesh per material plus a contact shadow; `buildStudioHeadphones` runs all steps at once. `ANCHORS` holds the two hotspot positions. `disposeObject` frees everything.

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
| `SceneFallback.jsx` | Photograph shown when WebGL is missing |

## Photo to 3D

`studio-wireless-headphones-cutout.webp` is the catalog photograph with its background removed. It is the first thing visitors see. The model starts in the same pose and size, the two cross-fade, then the model turns.

## Rules

- One WebGL canvas per page. It is created when needed and destroyed when leaving.
- Draw only when something changes. Stop when off screen or in a background tab.
- Load after the page has finished loading, or on the first scroll or pointer move.
- On `webglcontextlost`, go back to the photograph.
- Never build everything in one go. `prepareProduct` gives the page a turn at least every 10 ms or so, and shaders compile in parallel.
- The homepage times hidden frames first. Above 50 ms it lowers quality; if that is not enough, the photograph stays for the session.
- Register every resource in `cleanups` as soon as it exists. The clean-up test in `e2e/motion.e2e.mjs` counts what is left behind.
