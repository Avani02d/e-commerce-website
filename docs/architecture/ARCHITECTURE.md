# Shopwise+ — System & Workflow Architecture

Updated for `v4.1.0`. Diagram 20 is kept as history. Dotted lines are integrations that exist in the code and are **switched off on the live shop**.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
  User["Browser / PWA (React 19 + Vite 8)"] -->|"HTTPS / Same-Origin /api"| App["Vercel Function bom1 (Express 5)"]
  App -->|"Mongoose 9 (TLS)"| DB[("MongoDB Atlas M0: shopwise-prod")]
  App -.->|"PAYMENT_MODE=disabled"| RZP["Razorpay (mock / test / live)"]
  App -.->|"GOOGLE_CLIENT_ID unset"| Google["Google OIDC JWKS"]
  App -.->|"EMAIL_MODE=disabled"| Resend["Resend REST API"]
  App -.->|"IMAGE_STORAGE_MODE=disabled"| Cloud["Cloudinary REST API"]
  App -.->|"OPENAI_API_KEY unset: answers from the catalog"| OpenAI["OpenAI API"]
  Cron["Vercel Cron, daily"] -->|"CRON_SECRET"| App
```

## 2. Frontend Component Architecture

```mermaid
flowchart TD
  Main["main.jsx (ErrorBoundary + Providers)"] --> Theme["ThemeProvider"]
  Theme --> Auth["AuthProvider"]
  Auth --> Cart["CartProvider"]
  Cart --> Wish["WishlistProvider"]
  Wish --> Cmp["CompareProvider"]
  Cmp --> App["App.jsx (Layout + Routes)"]
  App --> Eager["Eager: Home, Products, ProductDetailsPage, Cart, Wishlist, Checkout, Account"]
  App --> Lazy["React.lazy: ComparePage, OrderDetailsPage, PasswordResetPages, Admin*"]
  App --> Chrome["Persistent: CompareTray, Chatbot, PwaManager"]
```

## 3. Backend Service Architecture

```mermaid
flowchart TD
  Server["server.js (validateEnv + connectDB + sweepers)"] --> App["app.js (createApp)"]
  App --> Sec["Helmet CSP + CORS + apiLimiter"]
  Sec --> Raw["Raw Body: /api/payments/webhook & /api/uploads"]
  Raw --> Json["express.json (1mb) + sanitizeRequest"]
  Json --> Routes["Express Routers (auth, products, recommendations, reviews, cart, coupons, orders, invoice, payments, ai, admin, analytics, notifications, uploads, maintenance)"]
  Routes --> Services["Services (search, recommendation, comparison, review, coupon, reservation, analytics, invoice, email, notification, imageStorage, googleAuth, product, inventory, audit, family)"]
  Services --> Models["Mongoose Models (13 collections)"]
```

## 4. MongoDB Database Schema (13 Collections)

```mermaid
erDiagram
  USER ||--o{ ORDER : places
  USER ||--o{ REVIEW : writes
  USER ||--o| CART : owns
  USER ||--o{ PRODUCTVIEW : views
  USER ||--o{ PASSWORDRESETTOKEN : requests
  PRODUCT ||--o{ REVIEW : receives
  PRODUCT ||--o{ PRODUCTVIEW : tracked_in
  COUPON ||--o{ COUPONREDEMPTION : tracks
  ORDER ||--o| COUPONREDEMPTION : applies
  PRODUCT ||--o{ STOCKMOVEMENT : "changes stock in"
  ORDER ||--o{ STOCKMOVEMENT : causes
  USER ||--o{ AUDITLOG : "acts as administrator in"
  RATELIMITCOUNTER {
    string key
    date expiresAt
  }
  NOTIFICATION {
    string type
    string status
    string idempotencyKey
    number attempts
  }
```

## 5. Authentication Workflow (Local JWT)

```mermaid
sequenceDiagram
  participant C as Client
  participant A as authController
  participant M as authMiddleware
  participant DB as MongoDB
  C->>A: POST /api/auth/login (email, password)
  A->>DB: User.findOne({email}).select("+password")
  A->>A: bcrypt.compare() + jwt.sign(HS256, 7d)
  A-->>C: { user, token }
  C->>M: Authorization: Bearer <token>
  M->>M: jwt.verify(algorithms: ["HS256"])
  M->>DB: Check User.passwordChangedAt vs iat
  M-->>C: Authorized (or 401 if invalidated)
```

## 6. Google OAuth / OIDC Workflow

```mermaid
sequenceDiagram
  participant C as Client
  participant G as googleAuthService
  participant J as Google JWKS
  participant DB as MongoDB
  C->>G: POST /api/auth/google { idToken }
  G->>J: Fetch & cache RS256 public keys (retry once on unknown kid)
  G->>G: Verify signature, iss, aud, azp, exp, nbf, sub, email_verified
  G->>DB: Lookup strictly by googleSub
  alt Existing email with password only
    G-->>C: 409 Conflict (require authenticated /api/auth/link/google)
  else New user
    G->>DB: Create role="user", authProvider="google"
    G-->>C: 201 { user, token }
  end
```

## 7. Hybrid Natural-Language Search Workflow (`hybrid-local`)

```mermaid
flowchart LR
  Q["Query e.g. 'headphones under 2000'"] --> Parse["Extract category, min/max price, budget intent, inStock,<br/>family and requirements (v4.1.0)"]
  Parse --> Syn["Expand synonyms & concepts"]
  Syn --> Fuzzy["Token + Levenshtein/bigram scoring"]
  Fuzzy --> Filter["Apply hard budget/category/stock filters"]
  Filter --> Out["Ranked results + matchReasons + empty suggestions"]
```

## 8. Personalized Recommendation Engine Workflow

```mermaid
flowchart TD
  Req["GET /api/recommendations"] --> Hist{"Has views, cart, or orders?"}
  Hist -- "No (Cold Start)" --> Pop["Rank real catalog by stock, viewCount, soldCount"]
  Hist -- "Yes" --> Sig["Collect user's own signals (ProductView, Cart, Orders)"]
  Sig --> Sim["Content-based scoring (category, tags, tokens, price proximity)"]
  Pop --> Out["Recommended + Recently Viewed + Popular (with honest reasons)"]
  Sim --> Out
```

## 9. Product Comparison Workflow

```mermaid
flowchart LR
  Tray["CompareTray (2-4 IDs)"] --> API["POST /api/products/compare"]
  API --> Load["Fetch real MongoDB Product docs"]
  Load --> Family["Rows from the shared family,<br/>or only the values all families share (v4.1.0)"]
  Family --> Mode{"OPENAI_API_KEY set?"}
  Mode -- "No" --> Det["Deterministic pros/cons & value summary"]
  Mode -- "Yes" --> LLM["Catalog-grounded summary (timeout + fallback)"]
  Det --> Table["ComparePage side-by-side table"]
  LLM --> Table
```

## 10. Multi-Turn AI Shopping Assistant Workflow

```mermaid
flowchart TD
  Msg["POST /api/ai (message, history)"] --> Guard["Rate limit (30/15m) + role allowlist (user/assistant only)"]
  Guard --> Cat["Read public catalog fields only (no PII/orders)"]
  Cat --> Route{"OPENAI_API_KEY set?"}
  Route -- "No" --> Demo["Catalog-aware demo fallback + clickable product links"]
  Route -- "Yes" --> OAI["OpenAI call (15s timeout, strict grounding prompt)"]
  OAI -- "Error/Timeout" --> Demo
```

## 11. Order Lifecycle

```mermaid
stateDiagram-v2
  [*] --> pending : POST /api/orders (atomic stock + coupon reserve)
  pending --> paid : verifyPayment / webhook (online only)
  pending --> cancelled : User cancel / Admin cancel / Online expiry
  paid --> shipped : Admin transition
  shipped --> delivered : Admin transition
  paid --> cancelled : Cancel (sets refund_pending + restock once)
  cancelled --> cancelled : Admin records the refund (refunded, moves no money)
```

## 12. Payment Verification Workflow

```mermaid
sequenceDiagram
  participant C as Client
  participant API as paymentController
  participant RZP as Razorpay
  participant DB as MongoDB
  C->>API: POST /api/payments/create-order { orderId }
  API->>DB: Load user's order, use server paymentAmount (paise)
  API->>RZP: Create gateway order (test or live mode)
  API-->>C: { paymentOrderId, amount, currency, keyId }
  C->>API: POST /api/payments/verify { orderId, paymentOrderId, paymentId, signature }
  API->>API: timingSafeEqual HMAC check
  API->>RZP: Confirm captured status, amount, currency
  API->>DB: Atomic mark paid (unique razorpayPaymentId) + redeem coupon
```

## 13. Coupon Redemption Workflow

```mermaid
flowchart LR
  Val["evaluateCoupon (integer paise)"] --> Res["Atomic findOneAndUpdate (usedCount < limit)"]
  Res --> Doc["Insert CouponRedemption (reserved)"]
  Doc -- "Order create fails / Cancel / Expiry" --> Rel["Single-use release (status=released, $inc -1)"]
  Doc -- "Payment verified" --> Red["markCouponRedeemed (status=redeemed)"]
```

## 14. Inventory Reservation Workflow

```mermaid
flowchart TD
  Ord["POST /api/orders"] --> Agg["Aggregate duplicate productIds"]
  Agg --> Dec["Atomic $inc stock: -qty where stock >= qty"]
  Dec -- "Any item fails" --> RB["Compensating bulkWrite rollback"]
  Dec -- "COD" --> Keep["No reservationExpiresAt (exempt from sweeper)"]
  Dec -- "Online" --> Exp["Set reservationExpiresAt (+30m)"]
  Exp --> Sweep["releaseExpiredOrders (startup + 5m) -> atomic cancel + restock once"]
```

## 15. Email Outbox & Password Reset Workflow

```mermaid
flowchart LR
  Evt["Auth / Order / Payment event"] --> Enq["enqueueNotification (unique idempotencyKey)"]
  Enq --> Mode{"EMAIL_MODE"}
  Mode -- "disabled" --> Dis["Store status=disabled"]
  Mode -- "preview" --> Prev["Store status=preview (reset link redacted)"]
  Mode -- "live" --> Claim["Atomic claim status=processing (max 3 attempts)"]
  Claim --> Resend["Resend REST API (8s timeout)"]
```

## 16. PDF Generation Workflow

```mermaid
flowchart LR
  Req["GET /api/orders/:id/pdf"] --> Auth["Verify owner OR admin (404 cross-user)"]
  Auth --> Snap["Read immutable order snapshot"]
  Snap --> PDF["In-memory pdfkit Buffer (INR prefix, no disk writes)"]
  PDF --> Label["COD/mock => Demonstration Order Summary"]
  Label --> Res["200 application/pdf + Cache-Control: no-store"]
```

## 17. Product Image Upload Workflow

```mermaid
flowchart LR
  Up["POST /api/uploads/products/:id/images (adminOnly)"] --> Raw["express.raw (max 2.5MB buffer)"]
  Raw --> Magic["Check magic bytes (JPEG/PNG/WebP only; reject SVG/exe)"]
  Magic --> Dim["Pure-JS dimension check (<=6000px, <=25MP)"]
  Dim --> Store{"IMAGE_STORAGE_MODE"}
  Store -- "local (dev only)" --> FS["UUID file under server/uploads/products/"]
  Store -- "cloudinary" --> CL["Signed upload under shopwise-products/prod_*"]
  Store -- "disabled (prod default)" --> E503["503 Service Unavailable"]
```

## 18. PWA Caching Architecture (`sw.js`)

```mermaid
flowchart TD
  Fetch["Service Worker fetch"] --> Deny{"Non-GET, cross-origin, /api/, /admin, /orders, /checkout, /reset-password, /uploads/, token=?"}
  Deny -- "Yes" --> Bypass["Bypass SW completely (never cache)"]
  Deny -- "No" --> Nav{"mode === navigate?"}
  Nav -- "Yes" --> Net["Network-first -> fallback ONLY offline.html"]
  Nav -- "No" --> Static["Cache-first versioned static assets (shopwise-static-v4)"]
```

## 19. CI/CD Pipeline (`.github/workflows/ci.yml`)

```mermaid
flowchart LR
  Push["Pull request / push to main"] --> CI["ubuntu-latest + MongoDB 8"]
  CI --> Check["npm ci + npm run check"]
  Check --> Tests["client, outage and server suites"]
  Tests --> E2E["Build mock flag + Playwright: shop, catalog, admin, motion and 3-engine suites"]
  E2E --> ProdBuild["Rebuild production-safe + secret scan + API smoke test + npm audit"]
```

## 20. Cloud Deployment Architecture (Render, until 26 December 2026)

```mermaid
flowchart LR
  GH["GitHub main (tag v2.0.0)"] -->|"Auto-deploy"| Render["Render Free Web Service (Node 22+, PORT=10000)"]
  Render -->|"TLS + IP Allowlist"| Atlas[("MongoDB Atlas M0 (shopwise-prod)")]
  Users["Public HTTPS Visitors"] -->|"Cloudflare Edge + HSTS"| Render
```

## 21. Vercel Serverless Production Architecture (Active)

```mermaid
flowchart LR
  Users["Public HTTPS Visitors"] -->|"Edge CDN (30 ms TTFB)"| CDN["Vercel Edge (client/dist + PWA assets)"]
  Users -->|"/api/* same-origin"| Fn["Vercel Function bom1 (api/index.js + Express 5)"]
  Cron["Vercel Cron (0 3 * * *)"] -->|"Bearer CRON_SECRET"| Fn
  Fn -->|"Cached Pool maxPoolSize=5 (TLS)"| Atlas[("MongoDB Atlas M0 (shopwise-prod)")]
  Fn -->|"Atomic TTL Counters"| RL[("RateLimitCounter Collection")]
  GH["GitHub main"] -->|"Auto-deploy"| CDN
  GH -->|"Auto-deploy"| Fn
```

## 22. 3D Rendering Pipeline & Progressive Enhancement (`v4.0.0`)

```mermaid
flowchart TD
  Page["Homepage: image, headline, price, actions"] --> Check{"768 px or wider, motion on,<br/>not a low-power or known slow device?"}
  Check -->|"No"| Photo["Image stays"]
  Check -->|"Yes, once the page is quiet<br/>or on first scroll or pointer move"| Chunks["Load StageScene (GSAP) + prepareProduct (Three.js)"]
  Tab["Product page: '3D view' tab"] --> Viewer["Load ProductModelViewer + prepareProduct"]
  Chunks --> Prep["prepareProduct: short steps<br/>lighting, model, textures, parallel shader compile"]
  Viewer --> Prep
  Prep -->|"No WebGL or context lost"| Photo
  Prep -->|"Homepage"| Time{"Time hidden frames:<br/>50 ms or less?"}
  Prep -->|"Viewer"| Show
  Time -->|"No"| Less["Fewer pixels, no moving shadow,<br/>time again"]
  Less -->|"Still slow: remember for the session"| Photo
  Less -->|"Fast enough"| Show
  Time -->|"Yes"| Show["Draw only when something changes"]
  Show --> Leave["Leave at any moment: cancellable() releases<br/>listeners, model, lights, renderer, context"]
```

## 23. Product Families, Search and Comparison (`v4.1.0`)

`server/data/families.js` lists what can be compared in each of the nine families: label, type, unit and, only where a difference helps every shopper, which direction is better. Four features read that one list, so they cannot disagree.

```mermaid
flowchart LR
  Fam["families.js<br/>what each family can be compared by"] --> Seed["seed:products<br/>checks types, reports first"]
  Fam --> Search["requirementParser<br/>'bags for a 16 inch laptop'"]
  Fam --> Matrix["comparisonService<br/>rows, differences, priorities"]
  Fam --> Page["Product page<br/>specifications"]
  Cat["catalog.js<br/>32 fictional products"] --> Seed
  Img["productImages.json<br/>written by the image import"] --> Seed
  Seed -->|"all three images present"| DB[("products")]
  Seed -->|"images missing"| Wait["Listed as waiting, not written"]
```

- **Search:** words become requirements such as `fits_up_to_in >= 16`. A product that lacks the value does not match. The answer says what was understood.
- **Comparison:** the server returns a score per priority for every product. `rankByPriorities` in the browser averages the ones the shopper chose. With no choice there is no recommendation, and a missing value scores 0 and is marked as unknown.
- **3D models:** `models.js` names a builder and its clickable points per product. Each builder is a separate 1 to 3 kB file, loaded only when its 3D view is opened.
- **Product views:** counted by `POST /api/products/:id/view` once per visit, so reading a product no longer writes to the database.

## 24. Administrator Access and the Activity Log (`v4.1.0`)

```mermaid
flowchart TD
  Req["Request to an administrator route"] --> Tok{"Valid session?"}
  Tok -->|"No"| R401["401"]
  Tok -->|"Yes"| Role{"Role in the database,<br/>not the one in the session"}
  Role -->|"Shopper or former administrator"| R403["403"]
  Role -->|"Administrator"| Do["Product, stock, order, coupon,<br/>review or role is changed"]
  Do -->|"stock changed"| Move[("stockmovements")]
  Do --> Log[("auditlogs: who, what, when.<br/>No route edits or deletes entries")]
```

The first administrator is made with `server/scripts/promoteAdmin.js`, which only reports unless `--apply` is given. Later role changes are made in the admin area and need the administrator's own password. One administrator always remains. `server/tests/lib/adminRoutes.js` reads all administrator routes from the routers, and a test tries each as every kind of user.
