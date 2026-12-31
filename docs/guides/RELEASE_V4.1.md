# Releasing v4.1.0: catalog and admin area

**Not released. Every step below that writes to the live shop needs the owner's approval.**

## Open points

| Point | Effect | What to do |
|---|---|---|
| **No permanent image storage** | Vercel does not keep files. With `IMAGE_STORAGE_MODE=disabled` (also what `local` becomes in production) uploads are refused with a message, never lost. Everything else in the product editor works | Release without uploads, or set up Cloudinary first (below) |
| Cloudinary was never tried with a real account | The code for it exists, but has no test against the real service | Upload and remove one image on a Preview deployment first |
| 21 of 26 new products have no pictures | They stay out of the live shop | Add them later with `seed:products` |
| Existing reviews count as "to check" | The menu shows them all once | Approve them in bulk |
| Marking an order as refunded moves no money | It is a record only | Refund first, then mark |

## Environment variables

No new variable is **required**. Keep these in Production: `NODE_ENV=production`, `PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`, `EMAIL_MODE=disabled`, and the existing `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` and `CRON_SECRET`. See [DEPLOYMENT.md](DEPLOYMENT.md).

The Preview scope must not use the live `MONGO_URI`.

Only for uploads: `IMAGE_STORAGE_MODE=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Server side only, never with `VITE_`.

## Database

All changes add something. Products and orders without the new fields keep working; tests cover this.

- New collections: `stockmovements`, `auditlogs`.
- New fields: products (SKU, options, status, low-stock level, catalog fields), orders (option, SKU, `refunded`), carts (option), reviews (checked by).
- New indexes. **Vercel does not create indexes**, so this is a step of its own. The shop works without them, only slower.

## Steps

1. **Back up everything** and keep the folder out of Git. Needs the [MongoDB Database Tools](https://www.mongodb.com/try/download/database-tools): `mongodump --uri "$MONGO_URI" --out backup-v4.0`. Atlas M0 makes no backups of its own. Try the copy: `mongorestore --uri mongodb://127.0.0.1:27017 --nsFrom "shopwise-prod.*" --nsTo "restore-check.*" backup-v4.0`.
2. Note the live deployment in Vercel. That is the one to go back to.
3. **Merge** the catalog pull request into `main`. Change the target of the admin pull request to `main`, wait for its checks, merge it. Each merge deploys.
4. **Check:** `/api/health` says `"database":"connected"`, the six products open, a cash on delivery order works, online payment is not offered.
5. **Indexes**, with `MONGO_URI` set for this one terminal: `npm --prefix server run indexes`, read the list, then `npm --prefix server run indexes -- --apply --database=<name>`.
6. **Administrator**, if there is none: `npm --prefix server run make:admin -- <email>`. Open `/admin` with it, and check that another account cannot.
7. **New products:** [CATALOG_MIGRATION.md](CATALOG_MIGRATION.md).

## Going back

1. **Before going back, look for drafts and archived products.** v4.0.0 does not know `status` and would sell them:
   `db.products.find({ status: { $in: ["draft", "archived"] } }, { name: 1, stock: 1 })`. Write down the stock, then set it to 0.
2. In Vercel: **Deployments**, the one from step 2, **Instant Rollback**. In Git: `git revert -m 1 <merge commit>`. Never force-push.
3. Leave the new fields, collections and indexes. Checked by running the v4.0.0 server on data from this version: it works, with two exceptions:
   - Products with options are sold as one product, at the lowest price and without the chosen option. Their sales lower the total but not the stock per option, so count those products again after returning to v4.1.0.
   - Orders marked `refunded` can be read, but not changed.
4. Restore the backup only if data is damaged. It also removes every order placed since.
