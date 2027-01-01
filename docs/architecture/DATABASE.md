# Database

MongoDB with Mongoose. The schemas in [`server/models/`](../../server/models/) are the source; this page explains them. The [architecture page](ARCHITECTURE.md#4-mongodb-database-schema-13-collections) shows how the collections are related.

On orders, prices and totals are stored in rupees, `discountAmount` and `paymentAmount` in paise. The server calculates in whole paise.

## Collections and indexes

13 collections with 41 indexes, not counting the `_id` index that MongoDB adds to each. On 1 January 2027 all 41 were present in the live database.

| Collection | Holds | Indexes |
|---|---|---|
| `products` | Catalog, options, images, stock | `category + createdAt`, `price + stock`, `soldCount + viewCount`, `family + price`, `status + createdAt`, `sku`, `variants.sku`, `catalogKey` (unique), text search |
| `orders` | Orders with the prices at that time | `user + createdAt`, `status + createdAt`, `user + paymentStatus`, `reservationExpiresAt`, `razorpayOrderId`, `razorpayPaymentId` (unique) |
| `users` | Accounts and roles | `email` (unique), `googleSub` (unique) |
| `carts` | One cart per customer | `user` (unique) |
| `reviews` | One review per customer and product | `user + product` (unique), `product + status + createdAt`, `product + status + rating`, `moderatedAt + createdAt` |
| `coupons` | Discount codes | `code` (unique), `isActive + expiresAt` |
| `couponredemptions` | Which order used which coupon | `order` (unique), `coupon + user + status` |
| `stockmovements` | Every change of stock and its reason | `createdAt`, `product + createdAt` |
| `auditlogs` | What administrators did | `createdAt`, `entityType + createdAt` |
| `notifications` | Emails to send, or listed while email is off | `idempotencyKey` (unique), `status + attempts + createdAt`, `type + createdAt`, `createdAt` |
| `productviews` | Products a customer looked at | `user + product` (unique), `user + viewedAt` |
| `passwordresettokens` | Hashes of reset links | `tokenHash` (unique), `user`, `expiresAt` (deletes itself) |
| `ratelimitcounters` | Number of requests per visitor | `key` (unique), `expiresAt` (deletes itself) |

## Creating indexes

Locally, Mongoose creates them at start. On Vercel this is switched off, so a new version with new indexes needs this step:

```bash
node server/scripts/checkIndexes.js --database=<name>                    # only reads
npm --prefix server run indexes -- --apply --database=<name>             # creates what is missing
```

The first command also finds indexes with other rules and values that appear twice although they must be unique.

## Scripts for data

All in `server/scripts/`. Those that write report first and need `--apply`. For a database that is not on this computer they also need its name. Two exceptions: `promoteAdmin.js` writes at once to a local database, and `attachProductImages.js` writes at once to any.

| Script | Purpose |
|---|---|
| `seedProducts.js` | Adds missing products and fills empty fields |
| `addProducts.js`, `undoProducts.js` | Only add products, and remove exactly those again |
| `checkIndexes.js`, `createIndexes.js` | See above |
| `recordCounts.js` | Fingerprint of every collection, to compare before and after |
| `promoteAdmin.js` | Gives an account the administrator role |
| `attachProductImages.js` | Used once for v3.0.0, kept for reference |
