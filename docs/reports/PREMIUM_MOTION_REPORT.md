# Premium 3D motion experience: implementation report

Branch `feature/premium-3d-motion-experience`, 27 December 2026. Merged in pull request #12 and live as v4.0.0.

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

| Page | Performance | Largest paint | Blocking time | Layout shift | Page weight |
|---|---|---|---|---|---|
| Home, phone | 95 → **98** | 2.79 → **2.33 s** | 19 → 32 ms | 0.046 → **0** | 732 → **532 kB** |
| Home, desktop | 100 → 100 | **0.51** → 0.57 s | 0 → 0 ms | 0.006 → **0** | 732 → **366 kB** |
| Catalog, phone | 91 → **98** | 3.16 → **2.34 s** | 5 → 13 ms | 0.095 → **0** | 584 → **324 kB** |
| Catalog, desktop | 100 → 100 | 0.70 → **0.53 s** | 0 → 0 ms | 0.001 → **0** | 584 → **324 kB** |
| Headphones, phone | 97 → **99** | 2.41 → **2.11 s** | 10 → 4 ms | 0 → 0 | 207 → 211 kB |
| Headphones, desktop | 100 → 100 | 0.63 → **0.47 s** | 0 → 0 ms | 0.042 → **0** | 207 → 196 kB |

Before is `7f84fc4` (v3.1.0). Both versions ran on one computer with the same data, one test at a time. Values are medians of three runs. Accessibility, best practices and SEO are 100 on every page, before and after. The home page on a phone varied most: 94, 98 and 99. These are local results; live results are below.

## Performance

| | Before | After |
|---|---|---|
| WebGL canvases on the homepage, desktop and tablet | 2 | 1 |
| WebGL canvases on the homepage, phone | 1 | 0 |
| Main script, gzip | 106.6 kB | 110.0 kB |
| Styles, gzip | 12.1 kB | 13.9 kB |
| 3D scripts on the desktop homepage, gzip (loaded after the page) | 144.5 kB | 198.3 kB |
| 3D scripts when a phone opens the viewer, gzip | 148.5 kB | 158.6 kB |

- **Model:** merged to one mesh per material. On desktop a frame takes 17 draw calls and 198,000 triangles, including the shadow pass. The touch version has 74,000 triangles and looks the same at the sizes used.
- **Frame rate:** scrolling through the story at 1440 × 900 on an Intel Iris Xe: 360 frames, median 16.7 ms, slowest 16.9 ms, model redrawn in 357.
- **Memory:** 15 trips between home and catalog, script memory levels off at 9.7 MB with one canvas alive.
- **At rest:** nothing is drawn when the scene is still, off screen or in a background tab. Rendering resolution is capped on large screens.

## Start-up blocking: cause and fix

The first version of this branch blocked the desktop homepage for about 110 ms in Lighthouse. Tracing every WebGL call in fresh browsers showed why: three.js waited about 120 ms for its lighting shader to compile, and the whole scene was built in one go.

| Change | Effect |
|---|---|
| Lighting shaders compile in parallel before they are needed | No waiting call |
| Model, lights and textures are set up in short steps | The page gets a turn in between |
| Together, fresh browser on Iris Xe | About 150 ms blocked → about 10 ms |

The geometry is identical (largest difference 0) and so are the rendered images, pixel by pixel.

GitHub's machines then showed a second problem: without a graphics card a frame takes about 140 ms. The homepage now times a few hidden frames first. Above 50 ms it lowers the quality, and if that is not enough it keeps the photograph for the session.

## Tests

| Check | Result |
|---|---|
| Server | 55 / 55 |
| Database outage | 3 / 3 |
| Client | 5 / 5 |
| Shop and sprint browser suites | 18, 9, 12, 13, 13: all pass |
| Motion, 3D, fallback, clean-up, focus and layout (new) | 21 / 21 |
| Shopping journey in three browser engines (new) | 35 / 35 |
| Dependency audit (root, client, server) | 0 known vulnerabilities |

The motion suite also passed from a fresh clone with `npm ci`. All of these checks also run in GitHub Actions.

The clean-up check leaves the homepage at different moments during 3D set-up and counts what remains: WebGL contexts, buffers, textures, programs, page-wide listeners and GSAP animations.

### Browsers

| Target | Kind | Homepage hero here |
|---|---|---|
| Chromium desktop | Real browser engine | 3D |
| Firefox desktop | Real browser engine | 3D |
| WebKit desktop | Real engine, close to Safari but not Safari | 3D |
| Pixel 7 | **Emulated** in Chromium | Photograph, by design |
| iPhone 14 | **Emulated** in WebKit | Photograph, by design |

Each target runs hero, story, viewer, navigation, cart, checkout with a mock payment, and a check for page errors.

## Live site

| Page | Performance, phone | Performance, desktop | Largest paint, phone | Largest paint, desktop | Layout shift |
|---|---|---|---|---|---|
| Home | 99 | 100 | 1.96 s | 0.41 s | 0 |
| Catalog | 99 | 100 | 1.98 s | 0.43 s | 0 |
| Headphones | 100 | 100 | 1.81 s | 0.43 s | 0 |

Measured on the live site on 27 December 2026, median of three runs. Accessibility, best practices and SEO are 100 on every page. Blocking time is at most 24 ms on phones and 0 on desktop.

The homepage, story, catalog, viewer and offline page passed read-only browser checks with no console errors. No order was placed and no account was used.

## Vercel preview

Checked on 27 December 2026 at commit `5f8cc1b`, with read-only requests. The preview has no database connection (`MONGO_URI` exists for production only), so it shows three built-in demo products and cannot reach real records.

| Check | Result |
|---|---|
| Homepage, story, catalog, viewer in light, dark and emulated phone | Pass, no console errors, no requests to other sites |
| `/api/health` | 200, `database: not-configured`, as expected here |
| Orders, payments, admin analytics and notifications without sign-in | 401 |
| Unknown API address | 404 as JSON |
| Installed app | Manifest, service worker `shopwise-static-v4` and offline page work |
| Security headers | HSTS, nosniff, frame and referrer rules on pages and API; Content-Security-Policy on the API only |
| Payments | No payment code in the scripts sent to the browser |

The demo products do not include the headphones. For the catalog, story and viewer screenshots the test browser used the live site's public product list.

| Preview page (median of 3) | Performance | Largest paint | Blocking time | Layout shift |
|---|---|---|---|---|
| Home, phone | 98 | 2.23 s | 108 ms | 0 |
| Home, desktop | 100 | 0.69 s | 0 ms | 0 |
| Catalog, phone | 97 | 2.27 s | 76 ms | 0 |
| Catalog, desktop | 100 | 0.54 s | 0 ms | 0 |
| Canvas tote, phone | 99 | 2.20 s | 0 ms | 0 |
| Canvas tote, desktop | 100 | 0.54 s | 0 ms | 0 |

Accessibility is 100. Best practices is 96 and SEO 58 on the preview, against 100 for both locally. Vercel marks previews as "do not index", which accounts for part of the SEO score. Neither finding appears on the live site, where both scores are 100.

Screenshots are in [`preview/`](../screenshots/premium-3d-motion/preview).

## Found and fixed during validation

- The scroll story drew every other frame (30 per second). It now draws every frame, with a test.
- Layout shift had grown on phones in the catalog (0.107) and product page (0.135). Both are 0, with a test.
- The closing cart could still be reached by keyboard and screen readers. Closing layers are now inert.
- At 320 px the homepage scrolled sideways by 7 px.
- After placing an order, the page stayed scrolled down past the confirmation.

## Known limitations

- **Not tested on physical phones or tablets, or in Safari itself.** Emulation copies screen size, touch and browser identity, not graphics hardware.
- Only Studio Wireless Headphones has a 3D model.
- Desktop downloads more 3D code than v3.1.0 (198 kB instead of 145 kB, compressed), after the page has loaded.
- The largest paint on the desktop homepage measured 0.06 s later than v3.1.0.
- One browser test timed out once while three suites shared the processor. It never happened again in 15 traced runs and 114 quick navigations, so the cause is unknown. No retries were added; the tests now name the request that hangs.
- GitHub's test machines have no graphics card, so Firefox and WebKit may check the photograph there instead of 3D. Locally all three show 3D.
- Pages served by Vercel have no Content-Security-Policy header; only API answers do. This is also true of v3.1.0 and was not changed.
- The offline page still has the cream background of the old design.
