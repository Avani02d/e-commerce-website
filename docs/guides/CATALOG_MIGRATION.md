# Adding the v4.1.0 catalog to production

**Not run yet. Every step that writes needs the owner's approval.**

## What changes

| | |
|---|---|
| Added | Products that have all three images: 5 at the moment, 26 in the end |
| Filled in | Empty fields of the six existing products: family, specifications, short description, key |
| Never touched | Prices, stock, names, descriptions, uploaded images, ratings, sales, users, carts, orders, reviews |

The new code works with the old data, so the code goes first.

## Steps

1. **Back up** the whole database, with `MONGO_URI` set for this one terminal. This needs the MongoDB Database Tools (`winget install MongoDB.DatabaseTools`).
   - Copy: `mongodump --uri "$MONGO_URI" --out backup-v4.0`. Keep the folder out of Git: it holds personal data.
   - Try the copy on this computer: `mongorestore --uri mongodb://127.0.0.1:27017 --nsFrom "shopwise-prod.*" --nsTo "restore-check.*" backup-v4.0`.
   - Count what is there, and save the answer. This only reads:
     `mongosh "$MONGO_URI" --quiet --eval 'db.getCollectionNames().sort().forEach((n) => print(n, db[n].countDocuments())); print("stock", db.products.aggregate([{ $group: { _id: null, n: { $sum: "$stock" } } }]).toArray()[0]?.n)'`
   - Run the same count on `restore-check`. The numbers must match. Then drop `restore-check`.
2. **Release the code** and check the shop with its six products.
3. **Report.** With `MONGO_URI` set for this one terminal: `npm --prefix server run seed:products`. Read the list. It should show 5 new, 6 filled, 21 waiting for images and no conflicts.
4. **Write:** `npm --prefix server run seed:products -- --apply --database=<name>`. This also creates the new indexes. Keep the output: it lists the identifier of every new product.
5. **Repeat step 3.** It must report 0 new and 0 filled.
6. **Check** the shop: 11 products, one old product's price and stock, a search and a comparison. Repeat the count from step 1: only `products` and the stock total may have grown by the new products, apart from what visitors did in the meantime.

When more images arrive, release them with the code and repeat steps 1 and 3 to 6.

## Going back

- Releasing the earlier version is safe. It ignores the new fields and shows the new products as ordinary ones.
- New products can be deleted by the identifiers from step 4, but only if nobody has ordered them. Otherwise set their stock to 0.
- Fields that were filled in do no harm. To remove them, restore the backup of the six products.

## Rehearsal

Done on 31 December 2026 on a local database holding the v4.0.0 products with changed prices and stock, and made-up orders, reviews and carts.

| Check | Result |
|---|---|
| New code on old data | 6 products, search works |
| Report only | Wrote nothing |
| Writing | 5 added. Every listed field of the six old products, and all orders, reviews and carts, stayed the same |
| Second run | Changed nothing |
| Shown products | 11, with all 45 image files present |
| v4.0.0 server on the new data | Products, search and product pages work |
| Deleting by the identifiers | The six old products remain |

Not rehearsed: `mongodump` and `mongorestore`, because the tools are not installed on that computer, and anything on Atlas itself.
