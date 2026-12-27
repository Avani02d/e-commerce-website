# Adding the v4.1.0 catalog to production

**Not run yet. Every step that writes needs the owner's approval.**

## What changes

| | |
|---|---|
| Added | Up to 26 products, only those with all three images |
| Filled in | Empty fields of the six existing products: family, specifications, short description, key |
| Never touched | Prices, stock, names, descriptions, uploaded images, ratings, sales, users, carts, orders, reviews |

The new code works with the old data, so the code goes first.

## Steps

1. **Back up** the `products` collection: `mongodump --uri "$MONGO_URI" --collection products --out backup`. Keep the folder out of Git.
2. **Release the code** and check the shop with its six products.
3. **Report.** With `MONGO_URI` set for this one terminal: `npm --prefix server run seed:products`. Read the list. It should show no conflicts.
4. **Write:** `npm --prefix server run seed:products -- --apply --database=<name>`. This also creates the new indexes. Keep the output: it lists the identifier of every new product.
5. **Repeat step 3.** It must report 0 new and 0 filled.
6. **Check** the shop: product count, one old product's price and stock, a search and a comparison.

## Going back

- Releasing the earlier version is safe. It ignores the new fields.
- New products can be deleted by the identifiers from step 4, but only if nobody has ordered them. Otherwise set their stock to 0.
- Fields that were filled in do no harm. To remove them, restore the backup of the six products.
