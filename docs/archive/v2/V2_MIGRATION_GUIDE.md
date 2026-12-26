# Shopwise+ v1.0.0 → v2.0 Migration Guide

All v2.0 MongoDB schema changes are **strictly additive and backward-compatible**. Existing `v1.0.0` documents in `users`, `products`, `carts`, and `orders` continue to work without destructive edits.

## Schema Additions

| Collection | New Optional Fields / Collections | Default / Compatibility |
|---|---|---|
| `products` | `tags`, `features`, `specs`, `viewCount`, `soldCount`, `ratingAverage`, `ratingCount`, `images` | Empty arrays/objects or `0`; existing `image` stays synced |
| `users` | `authProvider`, `googleSub` (unique sparse), `emailVerified`, `passwordChangedAt` | Existing password users default to `authProvider: "local"`, `passwordChangedAt: null` |
| `orders` | `subtotal`, `discountAmount`, `couponCode`, `couponId`, `paymentMethod: "razorpay_test"` | Existing orders continue to read cleanly (`discountAmount: 0`) |
| `productviews` | New collection (user browsing history) | Created automatically |
| `reviews` | New collection (`{ product, user }` unique index) | Created automatically |
| `coupons` | New collection (`code` unique uppercase index) | Created automatically |
| `couponredemptions` | New collection (concurrency-safe redemption tracking) | Created automatically |
| `notifications` | New collection (durable email outbox + sparse unique `idempotencyKey`) | Created automatically |
| `passwordresettokens` | New collection (SHA-256 `tokenHash` + TTL index `expireAfterSeconds: 3600`) | Created automatically |

## Recommended Migration Sequence (Run ONLY After Approval)

1. **Snapshot / Export (Atlas M0 Free limitation):** Atlas M0 does **not** include automated cloud backups. Before migrating `shopwise-prod`, run `mongodump` locally into a secure git-ignored directory if you need a rollback point.
2. **Deploy v2.0 Code:** Merge `feature/shopwise-v2` → `main` with safe defaults (`PAYMENT_MODE=disabled`, `EMAIL_MODE=disabled`, `IMAGE_STORAGE_MODE=disabled`, `ALLOW_LIVE_PAYMENTS=false`).
3. **Verify Indexes:** Mongoose creates additive indexes automatically on startup (`syncIndexes()` verified cleanly in tests across all 15 suites).
4. **Optional Enriched Seed:** Run `npm --prefix server run seed:products` (strictly idempotent; preserves existing products, users, and orders).
5. **Smoke Test:** Verify `/api/health`, homepage, search, compare, reviews, coupons, admin analytics, PDF download, and PWA manifest on live HTTPS.

## Rollback Procedure

- **Render:** Dashboard → `shopwise` → **Deploys** → click **Rollback** on the last healthy `v1.0.0` deploy (`a0c5e29`).
- **Git:** `v1.0.0` tag remains immutable (`git checkout v1.0.0`).
- **Database:** Additive fields are safely ignored by `v1.0.0` code; no destructive schema rollback is required.
