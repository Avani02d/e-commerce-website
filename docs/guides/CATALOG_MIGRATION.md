# Adding the v4.1.0 catalog to a database

**Done for the live shop on 1 January 2027**, with "Adding only the new products": 11 added, the 6 older ones unchanged. Kept for your own copy and for products that get their images later.

## Adding only the new products

For the live shop. `addProducts.js` can only insert, so the 6 existing products cannot change. The steps further down, with `seed:products`, also fill empty fields of those 6; that is a separate decision.

| | Command | Must say |
|---|---|---|
| Report | `node server/scripts/addProducts.js --database=shopwise-prod` | 11 new, 6 present, 15 left out, 0 conflicts |
| Write | the same with `--apply --expect=11 --save=<file>` | 11 added, 17 products now; 6 of 6 identical |
| Repeat the report | as above | 0 new, 17 present |
| Undo, report | `node server/scripts/undoProducts.js --database=shopwise-prod --file=<file>` | 11 can be removed |
| Undo | the same with `--apply` | 11 removed, 6 products left |

The user for writing needs `read` on `shopwise-prod` and the action `insert` on its collection `products`, nothing else. Undoing needs `remove` instead of `insert`. Products that were ordered, put into a cart, reviewed, used in a coupon or changed in stock are never removed; archive those in the admin area.

Until the fields are filled, the 6 old products show "Not listed" for specifications in the comparison. The catalog has no SKUs; they can be entered in the admin area.

Tried on 1 January 2027 on a temporary server restored from the live backup, with exactly these rights: report, write, repeat, two runs at once, undo. The 6 old products stayed identical in every field.

## What changes

| | |
|---|---|
| Added | Products that have all three images: 11 at the moment, 26 in the end |
| Filled in | Empty fields of the six existing products: family, specifications, short description, key |
| Never touched | Prices, stock, names, descriptions, uploaded images, ratings, sales, users, carts, orders, reviews |

The new code works with the old data, so the code goes first.

## Steps

1. **Back up** the whole database, restore the copy on this computer and compare the two. The commands are in [Backup and rollback](BACKUP_AND_ROLLBACK.md#back-up). Keep the backup outside the project folder: it holds personal data.
2. **Release the code** and check the shop with its six products.
3. **Report.** With `MONGO_URI` set for this one terminal: `npm --prefix server run seed:products`. Read the list. It should show 11 new, 6 filled, 15 waiting for images and no conflicts.
4. **Write:** `npm --prefix server run seed:products -- --apply --database=<name>`. This also creates the new indexes. Keep the output: it lists the identifier of every new product.
5. **Repeat step 3.** It must report 0 new and 0 filled.
6. **Check** the shop: 17 products, one old product's price and stock, a search and a comparison. Run the comparison from step 1 again: apart from what visitors did in the meantime, only `products` may differ, by the new products and the filled fields.

When more images arrive, release them with the code and repeat steps 1 and 3 to 6.

## Going back

- Releasing the earlier version is safe. It ignores the new fields and shows the new products as ordinary ones.
- New products can be deleted by the identifiers from step 4, but only if nobody has ordered them. Otherwise set their stock to 0.
- Fields that were filled in do no harm. To remove them, restore the backup.

## Rehearsal

Done on 31 December 2026 on a local database holding the v4.0.0 products with changed prices and stock, and made-up orders, reviews and carts.

| Check | Result |
|---|---|
| New code on old data | 6 products, search works |
| Report only | Wrote nothing |
| Writing | 11 added. Every listed field of the six old products, and all orders, reviews and carts, stayed the same |
| Second run | Changed nothing |
| Shown products | 17, with all 99 image files present |
| v4.0.0 server on the new data | Products, search and product pages work |
| Deleting by the identifiers | The six old products remain |

### Backup and restore

The same day, with MongoDB Database Tools 100.20.1 and made-up data: 221 records in 7 of 12 collections, among them 40 users, 120 orders and 6 products with 123 pieces in stock. Records were compared field by field, indexes by definition, stock per product.

| Check | Result |
|---|---|
| Backup restored into a separate database | All records, indexes and stock numbers identical |
| Catalog migration on the original | 17 products. Old stock and all other collections unchanged |
| Full restore after deleting orders and users and setting all stock to 0 | Everything is back as it was |
| Restoring `products` alone | Products are back; an order placed after the backup stays |
| Shop on the restored copy | Products and search work |

Not rehearsed: anything on Atlas itself.
