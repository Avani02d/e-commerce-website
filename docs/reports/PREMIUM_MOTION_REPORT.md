# Premium 3D motion experience: implementation report

Branch `feature/premium-3d-motion-experience`, 27 December 2026. Local commits only: not pushed, merged, tagged or deployed.

## Result

The homepage opens on the product photograph, which hands over to a 3D model that follows the cursor and, on desktop, leads a one-and-a-half-screen scroll story. The product viewer, cart, search, filters, compare, checkout and theme switch share one motion system. All existing features remain and every test suite passes.

## Videos

| Video | Shows |
|---|---|
| [cinematic-hero.mp4](../media/premium-3d-motion/cinematic-hero.mp4) | Photograph to 3D, cursor response, theme switch |
| [scroll-story.mp4](../media/premium-3d-motion/scroll-story.mp4) | The five scenes and the hand-off to products |
| [product-viewer.mp4](../media/premium-3d-motion/product-viewer.mp4) | Drag, zoom, reset, hotspots |

The recordings run at about 40 frames per second because capturing slows the page down. Without the recorder the story runs at 60.

## Before and after

Left: before. Right: after. More in [`after/`](../screenshots/premium-3d-motion/after) and [`before/`](../screenshots/premium-3d-motion/before).

![Homepage](../screenshots/premium-3d-motion/compare-hero.webp)
![Dark mode](../screenshots/premium-3d-motion/compare-dark.webp)
![Scroll story](../screenshots/premium-3d-motion/compare-story.webp)
![Catalog](../screenshots/premium-3d-motion/compare-products.webp)
![3D viewer](../screenshots/premium-3d-motion/compare-viewer.webp)
![Phone homepage](../screenshots/premium-3d-motion/compare-mobile.webp)
![Phone viewer](../screenshots/premium-3d-motion/compare-mobile-viewer.webp)

## Animation inventory

See [the motion system](../design/MOTION_DESIGN_SYSTEM.md#inventory): every animation, where it is, and which file holds it.

## Lighthouse

Both versions (`7f84fc4` and this branch) ran on the same computer with the same data and compressed files, one test at a time and alternating. Values are the median of three runs. Accessibility, best practices and SEO are 100 everywhere, before and after.

| Page | Performance | Largest paint | Blocking time | Layout shift |
|---|---|---|---|---|
| Home, phone | 97 → **99** | 2.35 → **2.19 s** | 23 → 60 ms | 0.047 → **0** |
| Home, desktop | 100 → 99 | 0.55 → **0.51 s** | 0 → **110 ms** | 0.006 → **0** |
| Catalog, phone | 91 → **98** | 3.17 → **2.34 s** | 22 → 16 ms | 0.095 → **0** |
| Catalog, desktop | 100 → 100 | 0.69 → **0.53 s** | 0 → 0 ms | 0.003 → **0** |
| Headphones, phone | 96 → **99** | 2.41 → **2.11 s** | 4 → 11 ms | 0.082 → **0** |
| Headphones, desktop | 100 → 100 | 0.63 → **0.49 s** | 0 → 0 ms | 0.039 → **0** |

These are local measurements. The live site has not been changed, so live numbers for this branch do not exist yet.

## Performance

| | Before | After |
|---|---|---|
| WebGL canvases on the homepage, desktop and tablet | 2 | 1 |
| WebGL canvases on the homepage, phone | 1 | 0 |
| Main script, gzip | 106.6 kB | 109.8 kB |
| Styles, gzip | 12.1 kB | 13.9 kB |
| 3D scripts on the desktop homepage, gzip (loaded after the page) | 144.5 kB | 197.3 kB |
| 3D scripts when a phone opens the viewer, gzip | 148.5 kB | 157.6 kB |
| Page weight in Lighthouse, home on phone | 732 kB | 532 kB |

- **Model:** merged to one mesh per material. On desktop a frame takes 17 draw calls and 198,000 triangles, including the shadow pass. The touch version has 74,000 triangles and looks the same at the sizes used.
- **Frame rate:** scrolling through the story at 1440 × 900 on an Intel Iris Xe: 360 frames, median 16.7 ms, slowest 16.9 ms, model redrawn in 357.
- **Memory:** 15 trips between home and catalog, script memory levels off at 9.7 MB with one canvas alive.
- **At rest:** nothing is drawn when the scene is still, off screen or in a background tab. Rendering resolution is capped on large screens.

## Tests

| Check | Result |
|---|---|
| Production build | Pass |
| Server | 55 / 55 |
| Database outage | 3 / 3 |
| Client | 5 / 5 |
| Browser suites (shop, sprint 1 to 4) | 18, 9, 12, 13, 13: all pass |
| Motion, 3D, focus, fallback and layout (new) | 19 / 19 |
| Dependency audit (root, client, server) | 0 known vulnerabilities |
| Impeccable detector | 0 real findings (was 4). It flags the hero photograph for being invisible once the model has replaced it, which is intended |

The new suite covers the mobile menu, cart and photo dialog by keyboard; reduced motion; missing and lost WebGL; and six widths from 320 to 1920 px with a slow connection.

Three existing test steps changed. The homepage check expects the approved headline, and two theme checks wait for the change, which now lands one frame after the click.

## Found and fixed during validation

- The scroll story drew every other frame (30 per second). It now draws every frame, with a test.
- Layout shift had grown on phones in the catalog (0.107) and product page (0.135). Both are 0, with a test.
- The closing cart could still be reached by keyboard and screen readers. Closing layers are now inert.
- At 320 px the homepage scrolled sideways by 7 px.
- After placing an order, the page stayed scrolled down past the confirmation.

## Regressions and open points

- **Desktop homepage blocking time rose from 0 to 110 ms**, while the 3D scene is built after the page is visible. It costs one performance point.
- **More 3D code on desktop**, mostly GSAP. It loads after the page.
- **One unexplained test timeout.** The shop suite once timed out opening the catalog while three suites shared the processor. It passed the next four runs, and 336 repeats of that navigation did not hang. In one of those repeat runs the test runner itself also ended without output. The cause of neither is known.
- **Not tested:** Safari, Firefox, and physical phones or tablets. Phone and tablet results come from Chrome's emulation.
- The motion suite is a separate command and is not part of the GitHub Actions workflow yet.
