# Shopwise+ v2.0.0 — REST API Reference

Base URL (production): `https://shopwise-plus.avanidpoojary.tech/api`  
Base URL (local dev via Vite proxy): `http://localhost:5173/api` (proxies to `http://localhost:5000/api`)

**Auth Convention:** Protected routes require `Authorization: Bearer <HS256_JWT>`. Admin routes additionally re-verify `user.role === "admin"` against MongoDB on every request.

**Global API Rate Limit:** `300` requests / `15 min` per IP. Route-specific limits are noted below.

---

## Health

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/health` | Public | Returns `200` (`database: "connected"` or `"not-configured"`) or `503` when `MONGO_URI` is set but unavailable |

## Authentication & Password Reset

| Method | Path | Auth | Limit | Notes |
|---|---|---|---|---|
| `GET` | `/auth/providers` | Public | API | Returns `{ local, googleEnabled, googleClientId, passwordResetEnabled }` |
| `POST` | `/auth/register` | Public | `20/15m` | Creates `role: "user"`, bcrypt cost `12`, enqueues welcome notification |
| `POST` | `/auth/login` | Public | `20/15m` | Returns `{ user, token }` (`HS256`, `7d`) |
| `POST` | `/auth/forgot-password` | Public | `10/15m` | `503` when `EMAIL_MODE=disabled`; anti-enumeration generic `200` otherwise |
| `POST` | `/auth/reset-password` | Public | `10/15m` | SHA-256 single-use token, 30-min expiry, sets `passwordChangedAt` (invalidates old JWTs) |
| `POST` | `/auth/google` | Public | `20/15m` | RS256 JWKS verification; `409` on email match with unlinked password account |
| `POST` | `/auth/link/google` | User | API | Authenticated linking of matching Google account email |
| `GET` | `/auth/me` | User | API | Returns current user profile |

## Products, Search & Comparison

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/products` | Public | Lists catalog (falls back to demo items if DB unavailable) |
| `GET` | `/products/search` | Public | Query params: `q`, `category`, `minPrice`, `maxPrice`, `inStock` — returns `mode: "hybrid-local"`, `interpreted`, `results`, `suggestions` |
| `POST` | `/products/compare` | Public | Body: `{ productIds: [id1, id2, ...] }` (2–4 distinct IDs) |
| `GET` | `/products/:id/similar` | Public | Content-based similar products |
| `GET` | `/products/:id` | Public | Fetches product and increments `viewCount` |
| `POST` | `/products` | Admin | Create product (mass-assignment whitelisted) |
| `PUT` | `/products/:id` | Admin | Update product |
| `DELETE` | `/products/:id` | Admin | Delete product |

## Recommendations

| Method | Path | Auth | Notes |
|---|---|---|---|
| `GET` | `/recommendations` | Optional | Personalized for signed-in users; cold-start real catalog ranking for guests |
| `POST` | `/recommendations/views` | User | Records authenticated `ProductView` |
| `DELETE` | `/recommendations/recent` | User | Clears caller's own `ProductView` history |

## Reviews & Ratings

| Method | Path | Auth | Limit | Notes |
|---|---|---|---|---|
| `GET` | `/products/:productId/reviews` | Public | API | Supports `sort`, `rating`, `page`; returns summary & distribution |
| `POST` | `/products/:productId/reviews` | User | `20/15m` | Unique per `{ product, user }`; distinguishes `Demo order` vs. `Verified purchase` |
| `PUT` | `/reviews/:id` | Owner | API | Edit own review |
| `DELETE` | `/reviews/:id` | Owner / Admin | API | Delete review and recompute product rating stats |
| `GET` | `/reviews/mine` | User | API | Caller's submitted reviews |
| `GET` | `/reviews/admin` | Admin | API | All reviews for moderation |
| `PATCH` | `/reviews/admin/:id/status` | Admin | API | Set `published`, `hidden`, or `flagged` |

## Cart & Coupons

| Method | Path | Auth | Limit | Notes |
|---|---|---|---|---|
| `GET` | `/cart` | User | API | Retrieve server-synced cart |
| `POST` | `/cart/items` | User | API | Add item (stock-validated) |
| `PUT` | `/cart/items/:productId` | User | API | Update quantity |
| `DELETE` | `/cart/items/:productId` | User | API | Remove item |
| `DELETE` | `/cart` | User | API | Clear cart |
| `POST` | `/coupons/validate` | User | `40/15m` | Server-side discount preview in integer paise |
| `GET/POST` | `/coupons/admin` | Admin | Admin | List / create coupons |
| `PUT` | `/coupons/admin/:id` | Admin | Admin | Edit coupon |
| `PATCH` | `/coupons/admin/:id/toggle` | Admin | Admin | Enable / disable coupon |
| `DELETE` | `/coupons/admin/:id` | Admin | Admin | Delete coupon |

## Orders & PDF Documents

| Method | Path | Auth | Limit | Notes |
|---|---|---|---|---|
| `GET` | `/orders` | User | API | Caller's orders |
| `POST` | `/orders` | User | `20/15m` | Order-first creation: server pricing, atomic stock & coupon reserve, open COD cap (`5`) |
| `GET` | `/orders/:id` | Owner | API | Order detail (`404` cross-user) |
| `GET` | `/orders/:id/pdf` | Owner / Admin | API | Streaming in-memory `pdfkit` PDF (`Cache-Control: no-store`, `Demonstration Order Summary` for COD/mock) |
| `PATCH` | `/orders/:id/cancel` | Owner | API | Atomic cancel, single-use restock + coupon release, `refund_pending` if paid |
| `GET` | `/orders/admin` | Admin | API | All orders with user info |
| `GET` | `/orders/admin/:id` | Admin | API | Admin order detail |
| `PATCH` | `/orders/admin/:id/status` | Admin | API | Transition `pending` / `paid` / `shipped` / `delivered` / `cancelled` |

## Payments & Webhooks

| Method | Path | Auth | Limit | Notes |
|---|---|---|---|---|
| `POST` | `/payments/create-order` | User | `40/15m` | Derives amount strictly from persisted `order.paymentAmount` (`503` when `PAYMENT_MODE=disabled`) |
| `POST` | `/payments/verify` | User | `40/15m` | `timingSafeEqual` HMAC verification + gateway capture check + replay protection |
| `POST` | `/payments/webhook` | Razorpay HMAC | `120/15m` | Raw-body HMAC verification, duplicate event guard, out-of-order safety (`503` when disabled) |

## Admin Area

Every path needs an administrator; the role is read from the database on each request. All admin paths, also those under `/orders`, `/coupons` and `/reviews`, share one limit of `1200/15m`. Lists take `page` and `limit` and return `items` and `pagination`. Changes are written to the activity log.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/admin/dashboard` | Totals, trend, recent orders and low stock for a date range |
| `GET` | `/admin/todo` | Counts of waiting work, shown in the menu, and whether customers really get emails (`emailsSent`) |
| `GET` | `/admin/activity` | Activity log |
| `GET` | `/admin/products`, `/admin/products/:id` | All products, drafts and archived ones included |
| `GET` | `/admin/products/options` | Categories, families and brands for the forms |
| `POST` | `/admin/products/bulk` | One action for several products |
| `POST` | `/admin/products/:id/duplicate` | Copy as a draft |
| `PATCH` | `/admin/products/:id/status` | `active`, `draft` or `archived` |
| `PUT` | `/admin/products/:id/images` | Order, main image and descriptions |
| `GET` | `/admin/inventory`, `/admin/inventory/movements` | Stock per product and option; history |
| `POST` | `/admin/inventory/adjust` | `{ reason, note, items: [{ productId, variantId, mode, value }] }` |
| `GET` | `/admin/customers`, `/admin/customers/:id`, `/admin/customers/:id/orders` | Accounts, profile, orders |
| `PATCH` | `/admin/customers/:id/role` | Needs the administrator's own password; `20/15m`. Not for one's own account, and one administrator always remains |
| `GET` | `/admin/orders` | Filtered order list |
| `POST` | `/admin/orders/:id/refunded` | Records that a refund was made. Moves no money |
| `GET` | `/admin/reviews` | Filtered review list |
| `POST` | `/admin/reviews/bulk` | One action for several reviews |

## Admin Analytics, Notifications & Image Uploads

| Method | Path | Auth | Limit | Notes |
|---|---|---|---|---|
| `GET` | `/admin/analytics/{overview,orders,revenue,products,inventory,customers,coupons,reviews}` | Admin | API | Real MongoDB aggregations with `range=today\|7d\|30d\|90d\|custom`; separates live Razorpay vs. COD/mock/`razorpay_test` |
| `GET` | `/admin/analytics/export` | Admin | API | CSV export (`orders`, `products`, `inventory`, `coupons`) with formula-injection neutralization |
| `GET` | `/admin/notifications` | Admin | API | Outbox list + summary counts |
| `GET` | `/admin/notifications/:id/preview` | Admin | API | Safe preview (password reset links redacted) |
| `POST` | `/admin/notifications/:id/retry` | Admin | API | Bounded retry (`maxAttempts: 3`; blocks password resets) |
| `GET` | `/uploads/status` | Admin | `120/15m` | Active storage mode, size cap, allowed MIME types |
| `POST` | `/uploads/products/:productId/images` | Admin | `120/15m` | Raw binary upload, magic-byte + decoded dimension check, max `2 MB` / `8` per product |
| `PATCH` | `/uploads/products/:productId/images/:imageId/primary` | Admin | `120/15m` | Set primary gallery image |
| `DELETE` | `/uploads/products/:productId/images/:imageId` | Admin | `120/15m` | Remove image and safely delete underlying asset |

## AI Shopping Assistant

| Method | Path | Auth | Limit | Notes |
|---|---|---|---|---|
| `POST` | `/ai` | Public | `30/15m` | Body: `{ message, history }`; validates `user`/`assistant` roles only, catalog-grounded, demo fallback when `OPENAI_API_KEY` unset |
