# Shopwise+: Technical Interview Preparation (130 Q&As)

Every answer below is grounded strictly in the **actual codebase**. Questions 1 to 103 were written for v2.0 to v3.0; where the 3D code has changed since, questions 104 to 130 are the current answer. No fabricated architecture or metrics.

---

## Project Overview (1–4)
1. **What problem does Shopwise+ solve?** It demonstrates a production-hardened full-stack e-commerce platform combining natural-language discovery, grounded AI assistance, concurrency-safe checkout/coupons, admin analytics, PDF order summaries, and installable PWA support on a `$0/month` free-tier stack.
2. **Why choose React 19 + Express 5 + MongoDB 8?** Fast iteration with shared JavaScript across frontend/backend, flexible additive product specs via Mongoose, native `node:test` runner, and clean static+API hosting from one Render service.
3. **What is the biggest difference between v1.0.0 and v2.0.0?** v1.0.0 shipped core storefront + hardened order-first payments; v2.0.0 added hybrid search, recommendations, comparison, reviews, coupons, Google OAuth backend, analytics, PDFs, email outbox, image uploads, PWA, and code splitting.
4. **How do you keep a public portfolio demo safe from financial or abuse risk?** `PAYMENT_MODE=disabled`, `ALLOW_LIVE_PAYMENTS=false`, `EMAIL_MODE=disabled`, `IMAGE_STORAGE_MODE=disabled`, per-user COD cap (`5`), order rate limits (`20/15m`), and clear demonstration disclaimers.

## React & Frontend Architecture (5–9)
5. **How is global state organized?** Context providers in `client/src/main.jsx`: `ThemeProvider`, `AuthProvider`, `CartProvider`, `WishlistProvider`, and `CompareProvider`, wrapped in an `ErrorBoundary`.
6. **Why use route-based code splitting with `React.lazy`?** Moving admin consoles, comparison, order details, and password reset into 10 lazy chunks reduced initial storefront JS payload by **~14.9%** (`358.41 kB` → `304.97 kB` before moving `ProductDetailsPage` back eagerly).
7. **Why keep `ProductDetailsPage` eagerly bundled?** Lazy-loading it created a cold slow-4G waterfall (`index.js` → lazy chunk → `/api/products/:id`). Eager bundling cut mobile LCP from `4.3s` to `3.8s` locally (`2.8s` warm live).
8. **How did you fix the `0.122` CLS on the Products page?** Replacing the single `<p>Loading…</p>` text with a 6-card fixed-height `ProductSkeletonGrid` matching `.product-image` + `.product-meta` heights cut CLS from `0.122` to **`0.002`**.
9. **How did you fix the Lighthouse `heading-order` accessibility issue?** Adding `<h2 className="sr-only">Product catalog</h2>` between `<h1>Products</h1>` and card `<h3>` titles (and moving the wishlist `<button>` outside `<Link>`) raised Products mobile A11y to **`100`**.

## JavaScript & API Client (10–13)
10. **What subtle bug did you catch in `client/src/services/api.js`?** Spreading `...options` after `headers` dropped `Content-Type: application/json` on authenticated POST/PUT requests. Destructuring `const { headers, ...rest } = options` fixed it permanently.
11. **Why use functional state updaters in Cart & Wishlist?** Rapid consecutive clicks suffered from stale closure reads; `setItems((current) => ...)` guarantees updates compose accurately.
12. **How do you prevent double form submissions?** Submit handlers guard on `if (saving) return; setSaving(true)` and disable buttons until the promise settles in `finally`.
13. **Why avoid hardcoded `http://localhost:5000/api` in Vite `.env`?** Vite bakes `VITE_*` variables into production bundles, which broke Helmet's `connect-src 'self'` CSP. Using Vite's `/api` dev proxy and same-origin `/api` in production keeps CSP strict and portable.

## Node.js & Express 5 (14–17)
14. **How does Express 5 differ for query sanitization?** `req.query` is getter-only in Express 5, so `sanitizeMiddleware.js` mutates keys in place rather than reassigning `req.query`.
15. **Why separate `createApp()` in `server/app.js` from `server/server.js`?** Decoupling lets integration tests and `e2e/run-isolated.mjs` spin up isolated ephemeral-port Express servers with programmatic `rateLimitOverrides`.
16. **How is `trust proxy` configured safely?** `app.set("trust proxy", 1)` trusts only Render's single reverse proxy hop so `express-rate-limit` reads the real client IP without trusting spoofed `X-Forwarded-For` chains.
17. **Why mount `express.raw()` before `express.json()` for webhooks and uploads?** Razorpay HMAC verification requires exact raw bytes, and image uploads validate raw binary magic bytes; mounting before JSON parsing avoids mutating payloads.

## REST APIs (18–20)
18. **How are HTTP status codes used consistently?** `400` invalid input, `401` missing/expired JWT, `403` insufficient role, `404` missing or cross-user resource (prevents ID enumeration), `409` state/concurrency conflict, `413` oversized upload, `429` rate/COD cap limit, `503` DB outage or disabled integration.
19. **How is MongoDB outage protection implemented?** `databaseRequired` returns `503` on auth/cart/order/payment/write endpoints when `readyState !== 1`; `GET /api/products` serves demo fallback; `AuthContext` preserves sessions on `503` and logs out only on `401`/`403`.
20. **How do you prevent mass assignment?** Controllers explicitly whitelist allowed fields (`pickProductPayload`, `pickShippingAddress`) instead of passing `req.body` directly into Mongoose `create`/`update`.

## MongoDB & Mongoose (21–24)
21. **Why use Mongoose 9's `{ returnDocument: "after" }`?** `{ new: true }` is deprecated in Mongoose 9; `{ returnDocument: "after" }` keeps updates warning-free and explicit.
22. **What indexes are critical in Shopwise+?** Unique email, unique sparse `googleSub`, unique sparse `razorpayPaymentId`, unique `{ product, user }` on `Review`, unique uppercase `Coupon.code`, unique sparse `Notification.idempotencyKey`, TTL index on `PasswordResetToken.expiresAt`, and text/category/price/popularity indexes on `Product`.
23. **How do you ensure backward compatibility during `v1.0 → v2.0` migration?** All v2 fields (`tags`, `features`, `specs`, `images`, `viewCount`, `soldCount`, `ratingAverage`, `ratingCount`, `passwordChangedAt`, `discountAmount`) are strictly additive with safe defaults.
24. **Why is `seedProducts.js` safe to run repeatedly against production?** It checks `Product.findOne({ name })`, never overwrites price/stock/reviews/edits, only inserts missing products, and only populates empty `tags`/`features`/`specs`.

## Authentication, Authorization & JWT (25–30)
25. **Why hash passwords with `bcryptjs` cost factor 12?** Cost 12 provides strong brute-force resistance while staying responsive on Render Free's single vCPU.
26. **Why explicitly pass `{ algorithms: ["HS256"] }` to `jwt.verify`?** It blocks algorithm-confusion attacks (such as `none` or RS256-as-HS256 substitution).
27. **Why re-query MongoDB inside `adminOnly` middleware?** JWTs are stateless; checking `User.findById(req.user.id).select("role")` revokes access immediately when an admin is demoted or deleted.
28. **How are existing JWTs invalidated after a password reset?** `resetPassword` sets `user.passwordChangedAt = new Date()`, and `authMiddleware.protect` rejects any JWT with `decoded.iat * 1000 < passwordChangedAt - 1000`.
29. **How do you prevent cross-user IDOR on orders and PDFs?** Customer endpoints query `{ _id, user: req.user.id }` and return `404` when absent or owned by another user.
30. **Why is `password` marked `select: false` in `User.js`?** It guarantees password hashes are never accidentally serialized in API responses; only `login`/`resetPassword`/`linkGoogleAccount` opt in via `.select("+password")`.

## Google OAuth / OIDC (31–34)
31. **How does `googleAuthService.js` verify Google ID tokens?** Using Node's native `node:crypto` RS256 verification against Google's official JWKS certs (`https://www.googleapis.com/oauth2/v3/certs`) with zero extra dependencies.
32. **Which JWT claims are verified?** `alg === "RS256"`, `kid` lookup, signature, `iss`, `aud`, `azp` (if present), `exp`, `nbf`, non-empty `sub`, and `email_verified === true`.
33. **How does it handle Google signing key rotation?** It caches JWKS honoring `Cache-Control` (capped at 6h) and triggers one forced refresh when an incoming token presents an unknown `kid`.
34. **Why refuse automatic linking by email match?** Matching email alone risks account takeover on unverified/pre-registered accounts; `googleSignIn` returns `409` and requires authenticated password login + `POST /api/auth/link/google`.

## Hybrid Natural-Language Search (35–38)
35. **Why call it `hybrid-local` instead of semantic embeddings?** Honesty and zero-cost reliability: `searchService.js` combines intent parsing (budget, category, stock), synonym expansion, and Levenshtein/bigram fuzzy scoring deterministically without a paid vector DB.
36. **How does budget extraction handle queries like `"headphones under ₹2,000"`?** Regex parses currency bounds (`under X`, `below X`, `between X and Y`, `affordable`), sets `maxPrice: 2000`, and applies it as a hard filter alongside relevance scoring.
37. **How does typo tolerance work?** Short Levenshtein edit distance / character bigram similarity lets `"sneekers"` still rank `Cloud Knit Sneakers` first.
38. **What happens when a query has zero exact matches?** It returns empty `results` alongside helpful `suggestions` (closest alternatives within catalog) so users never hit a dead end.

## Recommendations & Comparison (39–42)
39. **What signals feed `recommendationService.js`?** User's own `ProductView` history, cart items, past orders, category/tag overlap, and price proximity — strictly scoped to `req.user.id`.
40. **How do you handle cold-start users?** Guests or new accounts receive real catalog items ranked by availability, `viewCount`, and `soldCount` with transparent reason text (no fabricated stats).
41. **How can users clear browsing history?** `DELETE /api/recommendations/recent` deletes the authenticated user's `ProductView` rows and clears `localStorage`.
42. **How does product comparison avoid hallucinated specs?** `comparisonService.js` loads 2–4 real MongoDB `Product` documents and computes deterministic pros/cons and value-for-money comparisons exclusively from stored attributes.

## AI Shopping Assistant (43–46)
43. **How do you prevent forged `system` messages in multi-turn chat?** `aiController.js` filters conversation `history` strictly to `role: "user" | "assistant"` and caps message count and length.
44. **What data is shared with OpenAI when enabled?** Only public catalog fields (`name`, `category`, `price`, `stock`) — never emails, passwords, orders, or admin metrics.
45. **How does prompt-injection resistance work?** System instructions forbid ignoring guidelines, disclosing hidden instructions, or performing mutations; the assistant only returns advisory text and product IDs/links.
46. **What happens when `OPENAI_API_KEY` is unset or times out?** A 15-second timeout and graceful fallback route seamlessly to the catalog-aware deterministic demo responder.

## Payment Security & Webhooks (47–53)
47. **Why use an order-first payment flow?** Creating the order first persists authoritative prices and reserves stock before any money moves, preventing paid-but-unrecorded orders.
48. **Why store amounts in integer paise?** Eliminates IEEE 754 floating-point rounding bugs and matches Razorpay's integer minor-unit API.
49. **Why distinguish `PAYMENT_MODE=test` from `PAYMENT_MODE=live`?** `test` unconditionally rejects `rzp_live_*` keys even if `ALLOW_LIVE_PAYMENTS=true` and writes `paymentMethod: "razorpay_test"` so sandbox money never pollutes live revenue.
50. **Why use `crypto.timingSafeEqual`?** Prevents timing side-channel leaks during HMAC hex signature comparison.
51. **How are duplicate and out-of-order webhooks handled?** Processed event IDs are recorded via `$addToSet` in `processedWebhookEvents`; `payment.failed` only updates `{ paymentStatus: { $in: ["unpaid", "pending"] }, status: "pending" }` so it never downgrades paid/cancelled orders.
52. **What happens if a payment capture arrives after cancellation or expiry?** The cancelled order is never reopened (stock may be resold); `paymentStatus` is set to `"refund_pending"` for manual reconciliation.
53. **How is payment replay blocked across two orders?** `Order.razorpayPaymentId` carries a unique sparse MongoDB index, and `verifyPayment` enforces user ownership and exact `razorpayOrderId` binding.

## Inventory & Coupon Concurrency (54–58)
54. **How do you prevent overselling the last unit?** Atomic `Product.findOneAndUpdate({ _id, stock: { $gte: qty } }, { $inc: { stock: -qty, soldCount: qty } })` with compensating `bulkWrite` rollback if any subsequent item fails.
55. **How do you stop duplicate line items from bypassing stock checks?** `createOrder` aggregates duplicate `product` IDs inside a `Map` before validation and atomic decrement.
56. **How do COD and online reservations differ?** COD orders have no `reservationExpiresAt` (exempt from sweeper, capped at `5` open per user). Online unpaid orders expire after 30 min via startup + 5-min `releaseExpiredOrders`.
57. **How is double restocking prevented?** Conditional atomic transitions (`status: { $in: ["pending", "paid"] }` or `reservationExpiresAt: { $lte: now }`) ensure only one winning caller invokes `restockOrderItems`.
58. **How is coupon over-redemption prevented under concurrency?** `reserveCouponForOrder` checks `usedCount < totalUsageLimit` atomically alongside per-user redemption records, releasing once on order failure, cancellation, or expiry.

## Analytics, PDF, Email & Password Reset (59–66)
59. **Why separate financial buckets in Admin Analytics?** Counting simulated COD, mock, or `razorpay_test` totals as real revenue would be dishonest; `analyticsService.js` aggregates each into distinct integer-paise fields.
60. **How does CSV export block formula injection?** `escapeCsvCell` prefixes cells starting with `=`, `+`, `-`, `@`, tab, or CR with `'`.
61. **Why generate PDFs in memory with `pdfkit`?** Render Free uses ephemeral storage; buffering PDFs in memory avoids leaked temp files and broken downloads across restarts.
62. **Why render `INR` instead of `₹` inside `pdfkit`?** Built-in Helvetica lacks the Unicode Rupee glyph; `INR 1,299.00` renders cleanly everywhere.
63. **How do demonstration PDFs avoid legal misrepresentation?** COD/mock PDFs carry title `Demonstration Order Summary` and state clearly that no payment was collected, no goods ship, and it is not a tax invoice.
64. **How does the email outbox avoid double-sending?** `deliverNotification` atomically claims rows via `findOneAndUpdate` setting `status: "processing"` and `$inc: { attempts: 1 }`; `processPendingNotifications` recovers stale `processing` rows > 5 min old.
65. **How are password reset tokens protected?** `crypto.randomBytes(32)` token → SHA-256 hash stored with MongoDB TTL index → atomic single-use claim (`usedAt: null`) → generic anti-enumeration response → `[redacted reset link]` inside admin previews.
66. **Why build reset links from `CLIENT_URL` instead of `req.headers.host`?** Prevents Host-header poisoning attacks that redirect victims' reset tokens to attacker domains.

## Image Uploads & PWA (67–71)
67. **Why check magic bytes instead of `Content-Type` or file extension?** Client headers/extensions are trivially spoofed (e.g., SVG containing XSS disguised as `.png`).
68. **How do you guard against decompression bombs?** Pure-JS dimension parsers for PNG IHDR, JPEG SOF, and WebP VP8/VP8L/VP8X reject images above `6000×6000` or `25M` pixels.
69. **How do you prevent path traversal and arbitrary cloud deletions?** Local deletion validates `path.basename` + UUID regex + `UPLOAD_DIR + path.sep` prefix; Cloudinary deletion restricts `public_id` to `/^shopwise-products\/prod_[a-f0-9-]+$/i`.
70. **What must a service worker NEVER cache in an e-commerce app?** Non-GET mutations, `/api/`, `/admin`, `/orders`, `/checkout`, `/reset-password`, `/uploads/`, `token=`/`code=` URLs, cross-origin traffic, PDFs, CSVs, and JSON responses.
71. **What real CSP bug did E2E catch in `offline.html`?** `<button onclick="window.location.reload()">` triggered Helmet's `script-src-attr 'none'`; replacing it with `<a href="../../../">Try again</a>` achieved zero console errors.

## Testing, CI/CD, Deployment & Lessons Learned (72–80)
72. **Why add `playwright-core` and `lighthouse` to root `devDependencies` instead of `client/` or `server/`?** Eliminates scratch-dir fragility while keeping Render's `client/` and `server/` production installs minimal.
73. **How did you fix E2E HTTP `429` failures without weakening production rate limits?** `e2e/run-isolated.mjs` creates a temporary `shopwise_e2e_*` DB and passes programmatic `rateLimitOverrides` (never exposed via env var).
74. **Why did CI fail with `bad auth` / `test` DB collisions / `429` before going green?** Three real lessons: (1) Sprint 3/4 tests needed unique DB names appended to base `TEST_MONGO_URI`; (2) CI needed `playwright-core install --with-deps chromium` and `VITE_ENABLE_PAYMENTS=true` strictly for the mock E2E build; (3) `api.test.js` COD cap test needed a fresh user so the prior concurrency race winner couldn't leave an open COD order behind.
75. **How did `render.yaml` keep production safe by default?** (Render was retired with v2.1.0; the file is in the archive.) Ships `NODE_ENV=production`, `PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`, `EMAIL_MODE=disabled`, `IMAGE_STORAGE_MODE=disabled`.
76. **Why did Render return `502` on wakeup during deployment?** Rotating the Atlas `shopwise_app` password without matching Render's `MONGO_URI` caused `bad auth`, making `/api/health` return `503`. Updating both cleanly restored `HTTP 200 OK`.
77. **What are the main limitations of Render Free + Atlas M0?** Cold starts (~30–60s after 15m idle), ephemeral disk, 512 MB RAM, 512 MB Atlas storage, and no automated Atlas snapshots.
78. **How would you evolve this architecture for high traffic?** Add Redis for distributed rate limiting/sessions, move notifications to a dedicated worker queue (SQS/BullMQ), replace `hybrid-local` with vector embeddings when justified, and use MongoDB multi-document transactions on a replica set.
79. **How do you test without risking production data?** Local dev uses `127.0.0.1:27017/shopwise`; automated/E2E/Lighthouse scripts create and drop unique temp databases; live QA stays strictly read-only.
80. **What was the single most valuable engineering practice on this project?** Testing against real CI (`ubuntu-latest`) and live production HTTPS caught subtle real-world bugs (`offline.html` CSP, shared CI DB names, skeleton selectors, flaky concurrency test order, and `api.js` header spread) that happy-path coding would miss.

---

## Serverless & Vercel Migration Q&A (v2.1.0)

81. **Why migrate Shopwise+ from Render Free to Vercel Hobby?** Render Free slept after 15 minutes of inactivity, causing `~16.6 s` cold-start wakeups on `/api/health`. Vercel serves the Vite SPA from a global Edge CDN (`30 ms` root TTFB) and runs Express 5 functions in **`bom1` (Mumbai)** right beside MongoDB Atlas Mumbai (`152–263 ms` API TTFB), keeping hosting at `$0/month`.
82. **How does Express 5 run inside a Vercel serverless function without rewriting to Next.js?** `server/app.js` was already decoupled from `server/server.js`. `api/index.js` initializes env validation once per cold start, caches the Express app and MongoDB connection, skips `express.static(distDir)` when `VERCEL=1`, and exports a standard `(req, res)` handler routed via `vercel.json`.
83. **How are MongoDB connections reused in serverless functions?** `server/config/db.js` stores `{ conn, promise, uri }` on `globalThis.__shopwiseMongoose`. Warm invocations reuse `conn`, concurrent cold starts await the single shared `promise`, failed promises reset so subsequent calls recover, pool size is capped (`maxPoolSize: 5`, `minPoolSize: 0`), and `autoIndex` is disabled in serverless production.
84. **How did you replace persistent `setInterval()` background workers on Vercel Hobby?** Because serverless instances freeze after returning a response and Hobby caps crons at once daily, `releaseExpiredOrders()` runs opportunistically via a throttled `reconcileExpiredOrdersIfDue()` helper on order/payment requests **and** via a `CRON_SECRET`-protected `GET/POST /api/internal/maintenance/sweep` scheduled daily (`0 3 * * *`). Notification enqueues are awaited safely under serverless mode so DB writes finish before freeze.
85. **How does distributed rate limiting work across concurrent serverless instances?** In-memory `express-rate-limit` counters diverge across parallel instances. `MongoRateLimitStore` writes atomic `findOneAndUpdate` counters into a TTL-indexed `RateLimitCounter` collection (verified live across 5 parallel requests: `r=294 → 293 → 292 → 291 → 290`) and falls back automatically to in-memory if MongoDB is temporarily disconnected.
86. **Do serverless cold starts still happen on Vercel?** Yes — after idle periods, the first invocation initializes Node.js, the Express app, and the MongoDB TLS pool. However, static frontend assets bypass functions entirely (`30 ms` Edge TTFB), and warm API calls in `bom1` complete in `~152–263 ms` rather than Render Free's `16.6 s` wakeup.
87. **How does Vercel serverless hosting differ from traditional Render container hosting?** Traditional containers run one always-on process with local memory, persistent timers, and predictable egress IPs (at the cost of sleep on free tiers). Serverless functions scale per request with stateless execution, no persistent local disk, ephemeral memory, once-daily Hobby crons, and dynamic outbound IPs — requiring external state (Atlas + TTL rate limiter), idempotent cron sweeps, and explicit `includeFiles` bundling for runtime assets like `pdfkit` fonts.
88. **What happens to installed PWAs when migrating from Render to Vercel?** Service workers and caches are strictly origin-scoped. Existing installations tied to `https://shopwise-q9d2.onrender.com` cannot automatically migrate to `https://shopwise-plus.vercel.app`; users must uninstall the old shortcut and reinstall from the Vercel origin.

### 3D Motion Graphics, WebGL & Performance (`v3.0.0`)

89. **Why did you use raw Three.js directly instead of React Three Fiber or Spline?** Direct `three` integration avoids React 19 peer-dependency churn, avoids paid Spline hosting, removes duplicate animation libraries, keeps total initial JS overhead to `+1.25 kB` gzip, and gives exact control over `requestAnimationFrame` suspension and GPU disposal.
90. **How did you prevent Three.js from blocking initial page load?** The eager WebP hero poster (`studio-wireless-headphones-1.webp`) renders outside `React.lazy` in `client/src/App.jsx`, while `ProductScene` and `buildHeadphones.js` (`142.36 kB` gzip) load asynchronously only when near the viewport and after initial paint settles.
91. **What happened when two WebGL canvases mounted eagerly on the homepage?** Local Lighthouse mobile `TBT` spiked to `1,000 ms` (`Perf=56`). Deferring WebGL mounting, removing the global hero preload, and decoupling the static poster cut mobile `TBT` to `20 ms` (`98%` reduction) and lifted live Vercel scores to `100` Desktop / `97` Mobile.
92. **How did you match the procedural 3D headphones to the catalog images?** Built `buildStudioHeadphones()` in `client/src/components/three/buildHeadphones.js` with a seamless leather-wrapped `CatmullRomCurve3` arch, flush gunmetal collars, `LatheGeometry` chamfered shells, `#C26846` copper accent rings, a deterministic `256×256` leather micro-grain `CanvasTexture` bump map, and a baked radial contact shadow.
93. **Why use `RoomEnvironment` + `PMREMGenerator` instead of an external `.hdr` file?** External HDR maps add hundreds of kilobytes to network requests and can fail offline. Procedural `RoomEnvironment` creates neutral studio reflections entirely on the GPU with zero network fetches.
94. **How are GPU resources freed when a 3D component unmounts?** `disposeObject()` traverses the scene graph to dispose every geometry, material, and texture map (`map`, `bumpMap`, `normalMap`, etc.), alongside cancelling `rAF`, disconnecting `ResizeObserver`/`IntersectionObserver`, and disposing `OrbitControls`, `envRT`, `pmrem`, and `WebGLRenderer`.
95. **How does the app handle WebGL unavailability or context loss?** Both `ProductScene` and `ProductModelViewer` check WebGL support before mounting, listen for `webglcontextlost`, wrap renders inside `ErrorBoundary`, and fall back gracefully to `SceneFallback` displaying the studio WebP image.
96. **How does scroll-driven storytelling avoid scroll hijacking?** `StoryShowcase.jsx` attaches a passive `scroll` listener throttled with `requestAnimationFrame` that maps natural vertical viewport progress (`0→1`) to camera depth, rotation, and active spec steps (`01–03`). Normal browser scrolling is never intercepted.
97. **Why do only Studio Wireless Headphones have a 3D model?** `hasVerified3DModel()` in `client/src/utils/productMedia.js` gates the 3D tab honestly to products with an accurate, verified model. The other five catalog items keep multi-angle WebP studio galleries rather than showing mismatched placeholders.
98. **How are animation loops paused when offscreen or hidden?** `IntersectionObserver` tracks viewport visibility and `document.visibilitychange` tracks tab focus; `tick()` stops scheduling `requestAnimationFrame` whenever either is false and resumes cleanly when visible again.
99. **How is mobile performance protected for 3D scenes?** Narrow touch viewports (`< 768px` with `pointer: coarse`) stay on the eager static WebP poster on the homepage (skipping hero `buildHeadphones.js` download entirely), pixel ratio is capped at `1.5` on coarse pointers, and interactive 3D remains on demand under the product page **`3D view`** tab.
100. **How did you implement reduced-motion accessibility?** `MotionContext.jsx` subscribes to `prefers-reduced-motion: reduce`, exposes a persistent footer **`Motion: Full / Reduced`** toggle (`localStorage: shopwise-motion`), prevents WebGL loops from mounting when reduced, and collapses CSS transition durations to `0.01ms`.
101. **Why avoid WebGL canvases on every product card in the catalog?** Rendering 6+ separate WebGL contexts wastes GPU memory and hits browser context limits. Instead, desktop fine pointers get a restrained CSS 3D `perspective(900px) rotateX/Y` tilt (`±2.25°`) with zero extra WebGL overhead.
102. **How did you verify 3D visuals and contrast during QA?** Headless Playwright Chromium rendered live WebGL via SwiftShader across `320–1920px`, confirming flush yoke geometry, zero console/page errors, and zero overflows. Live Lighthouse JSON audits then caught and fixed inactive `.story-step` contrast (`opacity: 0.62` → `1` with left accent bar) and footer heading order (`h3` → `h2`).
103. **Why exclude Three.js chunks from the PWA precache list?** Precache manifests bloat initial service-worker installs for users who never open 3D views. `client/public/sw.js` (`shopwise-static-v3`) keeps the install shell tiny and continues excluding all `/api/`, `/admin`, `/orders`, and token routes.

### Cinematic 3D, Performance & Testing (`v4.0.0`)

These replace the 3D details in 89 to 103: `ProductScene` and `StoryShowcase` no longer exist, and the lighting is no longer `RoomEnvironment`.

104. **How does the homepage hand over from an image to 3D?** The cut-out product image is in the first paint. The model starts in the same pose and at the same size, measured from the image's position on screen, and the two cross-fade. If 3D never arrives, the page is still complete.
105. **The first version blocked the main thread. How did you find out why?** Lighthouse showed 110 ms of blocking on desktop. I wrapped every WebGL call with a timer in fresh browsers. One `getProgramInfoLog` call took about 120 ms: three.js's `PMREMGenerator` compiles its lighting shader on first use and waits for it.
106. **How did you remove that wait?** `bakeEnvironmentAsync` runs the prefilter once with a recording renderer that only notes the materials. `compileAsync` compiles those in parallel, then the prefilter runs for real with programs that are ready. The model is also built by a generator that yields to the browser between steps.
107. **How do you know the optimization did not change the picture?** Vertex positions, normals, UVs and indices were compared before and after: the largest difference was 0. Screenshots of the hero in both themes and of the story scene were identical pixel by pixel.
108. **What happens on a computer without a graphics card?** CI showed it: 140 ms per frame. The scene now times a few hidden frames using a WebGL fence, so the page is not blocked. Slow devices get fewer pixels and no moving shadow, or keep the image, which is remembered for the session.
109. **Why use GSAP for some motion and CSS for the rest?** Only the scroll story needs a timeline tied to scroll. It loads with the 3D code. Everything else is CSS transitions or the Web Animations API, which can be interrupted and add nothing to download.
110. **How does the scroll story avoid taking over scrolling?** The section is taller than the screen and its content is `position: sticky`. ScrollTrigger only reads the position. Phones, tablets and reduced motion get a normal page.
111. **How do you test that 3D is cleaned up?** A test counts live WebGL contexts, buffers, textures, programs, framebuffers and page-wide listeners while it leaves the homepage at different moments. It caught a mistake in my own optimization: a render target used after it was disposed, which left 36 framebuffers behind in some runs.
112. **How did you handle a test that hung once?** I did not add retries. Fifteen traced runs of the three suites that had been running and 114 quick navigations did not reproduce it. I replaced `networkidle`, which hides the reason, with a wait on the page's own API requests that names whatever is pending. The original cause is still unknown.
113. **What did cross-browser testing find?** The shop works in Chromium, Firefox and WebKit. WebKit applies `upgrade-insecure-requests` to local HTTP addresses, so the test leaves out that one directive for its local page. The security headers were not changed.
114. **Is that the same as testing on an iPhone?** No. Playwright's WebKit is close to Safari's engine, and the emulated iPhone copies screen size, touch and user agent. Real devices differ in graphics, memory and browser controls. That is listed as not tested.
115. **What would you do next?** Test on physical phones, add 3D for a second product only if accurate references exist, and measure real visitors rather than only lab scores.

### Discovery, Comparison & Data Migration (`v4.1.0`)

116. **How does the search understand "bags for a 16 inch laptop"?** `requirementParser` turns words into requirements on typed values, here a laptop size of at least 16 inches, and "bags" into the families that are bags. Products that fail a requirement are left out, the rest are ranked by text match.
117. **Why not use a language model or embeddings?** The catalog is small and its values are typed, so rules answer in milliseconds, cost nothing, give the same result every time and can say what they understood. The limit is wording nobody thought of. With thousands of products I would add embeddings to find candidates and keep the rules for hard limits.
118. **What does "category-aware" mean in the comparison?** Each family has its own list of values in `families.js`. Sneakers are compared by upper, sole and weight per shoe, earbuds by battery and water rating. Different families are only compared by the values they share.
119. **How do you avoid claiming that one product is better?** The list says "more" or "less" is better only where that helps every shopper, such as battery life. There is no overall winner until the shopper picks priorities. Ties are reported as ties, and the calculation can be opened.
120. **How do you stop unfinished products from appearing?** The seed script writes only products with all three images. A product without them is listed as waiting. The rule is in one function, and tests cover it.
121. **How would you change production data safely?** Report first, write only with `--apply` and the database's name, add but never overwrite, and make a second run change nothing. I rehearsed it on v4.0.0 data with edited prices, orders and reviews, and compared every one of them before and after.
122. **What if you have to go back after the migration?** I ran the v4.0.0 server on the migrated data: it works, because the changes only add fields. New products can be deleted by the identifiers the script prints, unless somebody ordered one; then the stock is set to 0.
123. **How are six 3D models possible without slowing the shop?** Each is a small function that builds shapes in code, 1 to 3 kB compressed. The shared viewer handles light, controls and clean-up, and nothing is loaded until the 3D view is opened. There is never more than one canvas.
124. **Where do the 3D models come from?** I built them from the product's own images. They are labelled as illustrations, and show no internal parts, because I have no source for those.
125. **Phones downloaded photos that were too large. How did you find that?** Lighthouse showed a later largest paint on the phone catalog. The `sizes` attribute promised a wider card than the page draws. With the real widths, phones fetch a smaller file, and the large homepage photo a sharper one.
126. **What did a final check find that tests had not?** One suggested search returned nothing, because the matching product was not on sale yet. A label said "Frequently ordered" after a single order. Both were fixed, and a test now runs every suggestion against the products on sale.
127. **Two branches changed the same project at once. How did you avoid conflicts?** Each had its own Git worktree. The admin branch builds on the catalog branch, so the order of merging is clear. I merged them in a temporary copy and ran the suites of both there before proposing the release.
128. **How do you know that no admin route is open by mistake?** A test reads the routes from the routers instead of from a list I keep, and fails if one under `/admin` has no administrator check. It tries each as visitor, with an invalid session, as shopper, with an old administrator session and as administrator. The role comes from the database on every request, so an old session gives nothing.
129. **How did you test changes on the live shop without leaving traces?** I rehearsed every step on a local copy shaped like the live shop and measured which records each step leaves. Then I did it live with a separate customer account: draft product, stock up and down, coupon, one cash on delivery order that was cancelled, one review. Afterwards the catalog was compared with a copy from before. Products and stock were the same. What stays is known: the customer, the cancelled order, unsent notifications and the log.
130. **How do you go back after two deployments?** Instant Rollback on the Hobby plan reaches only the deployment before. So I bundle changes into as few merges as possible, use merge commits, and tried the reverts on a copy: reverting both merges, newest first, gives exactly the files of v4.0.0. The database changes only add fields, so the old version can read them.
