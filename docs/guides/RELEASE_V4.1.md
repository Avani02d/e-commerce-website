# Releasing v4.1.0: catalog and admin area

**Not released. Every step that writes to the live shop needs the owner's approval.** Commands are for Windows PowerShell, started in the project folder.

## Open points

| Point | Blocks the release? | What to do |
|---|---|---|
| Owner's approval | **Yes** | Each merge into `main` goes live at once |
| Backup of the live database | **Yes** | [Install the tools](#install-the-backup-tools), then [back up](#back-up-and-try-the-copy) |
| Real phones and Safari | Recommended first | [Device checklist](../testing/DEVICE_CHECKLIST_V4.1.md) |
| Preview shares `JWT_SECRET` and `CRON_SECRET` with Production | Recommended first | [Separate secrets](#separate-secrets-for-preview) |
| No permanent image storage | No | Uploads stay off and are refused with a message, never lost. [Turning them on](#turning-uploads-on-later) |
| 15 of 26 new products have no pictures | No | They are not written to the live database |
| **"Mark as refunded" pays nothing back** | No | It only records a refund. Send the money first, in the Razorpay dashboard or by hand, then mark the order |
| Existing reviews count as "to check" | No | Approve them in bulk |

## Environment variables

Nothing new is required and nothing in Production has to change. These must stay: `PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`, `IMAGE_STORAGE_MODE=disabled`, `EMAIL_MODE=disabled`. `MONGO_URI` must stay limited to Production.

### Separate secrets for Preview

A session signed on a preview is also valid in the live shop while both use the same secret. Previews need a Vercel login and have no database today, so the risk is small.

1. Make two new values, one per run: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Do not save them in the project or send them to anyone.
2. Vercel, project **shopwise-plus**, **Settings**, **Environment Variables**, `JWT_SECRET`, **Edit**: untick **Preview**, leave **Production** ticked and the value alone. Save.
   **If Vercel asks for the value again, cancel.** A new Production value signs out every customer.
3. **Add Environment Variable:** `JWT_SECRET`, the first new value, only **Preview** ticked.
4. The same for `CRON_SECRET` with the second value.
5. The list must show each name twice: once Production, once Preview.
6. Only new deployments use it. Redeploy a **preview**. Production needs no redeployment.

## Install the backup tools

`winget install MongoDB.DatabaseTools`, then open a new PowerShell window. If `mongodump --version` is not found, add the tools for this window:

```powershell
$env:Path += ";" + (Get-ChildItem "C:\Program Files\MongoDB\Tools" -Recurse -Filter mongodump.exe | Select-Object -First 1).DirectoryName
```

Without winget: [download page](https://www.mongodb.com/try/download/database-tools), "Windows x86_64", MSI.

## Back up and try the copy

Atlas M0 makes no backups of its own. Choose a quiet moment, and keep these files **outside the project folder**: they hold customers' personal data.

```powershell
# 1. The address from Atlas, with /shopwise-prod before the question mark. Only this window knows it.
$env:MONGO_URI = Read-Host "MONGO_URI"
$b = "$HOME\shopwise-backup"; New-Item -ItemType Directory -Force $b

# 2. Fingerprint of every collection. Only reads.
npm --prefix server run -s counts -- --save="$b\before.json"

# 3. Backup. Only reads.
mongodump --uri="$env:MONGO_URI" --gzip --archive="$b\before.gz"

# 4. Trial restore on this computer. The last line must say "0 document(s) failed to restore".
mongorestore --uri="mongodb://127.0.0.1:27017" --gzip --archive="$b\before.gz" --nsFrom="shopwise-prod.*" --nsTo="shopwise_restore_check.*" --drop

# 5. Compare the copy. Every line must say "same".
$live = $env:MONGO_URI
$env:MONGO_URI = "mongodb://127.0.0.1:27017/shopwise_restore_check"
npm --prefix server run -s counts -- --compare="$b\before.json"

# 6. Remove the copy, and go back to the live address
mongosh "$env:MONGO_URI" --quiet --eval "db.dropDatabase()"
$env:MONGO_URI = $live
```

`ratelimitcounters` may differ, and so may anything a visitor did between steps 2 and 3. If anything else differs, stop.

## Release

1. **Back up** as above. The trial restore must match.
2. In Vercel, **Deployments:** write down the address of the current Production deployment. That is the one to go back to.
3. **Merge pull request 14** into `main`. Wait until Vercel says Ready.
4. **Check:** `/api/health` says `"database":"connected"`, and the shop shows its six products.
5. **Pull request 15:** change its target to `main`, wait for all checks, merge, wait for Ready.
6. **Fingerprint again:** `npm --prefix server run -s counts -- --compare="$b\before.json"`. Users, orders, coupons and carts must be "same", apart from what visitors did.
7. **Indexes**, which Vercel does not create: `npm --prefix server run indexes`, read the list, then `npm --prefix server run indexes -- --apply --database=shopwise-prod`.
8. **Administrator**, if there is none: `npm --prefix server run make:admin -- <email>`, then sign in again.
9. **New products:** the report, write and repeat steps of [CATALOG_MIGRATION.md](CATALOG_MIGRATION.md). The report must say 11 new, 6 filled, 15 waiting, 0 conflicts.
10. **Fingerprint again.** It must say "6 kept price, stock and text, 0 changed, 0 missing". A sale in between changes the stock of that product.
11. Go through the list below. Then close the PowerShell window, so that it forgets the address.

## Check after the release

- [ ] `/api/health`: `"ok":true`, `"database":"connected"`
- [ ] The shop shows 17 products, all with pictures. Searching for "Campus Backpack" does not show that product
- [ ] An existing customer can sign in and sees earlier orders
- [ ] A coupon that existed before still works
- [ ] A cash on delivery order works and takes one from stock. Cancel it: the stock comes back
- [ ] Checkout offers no online payment
- [ ] `/admin` opens for the administrator and is refused for another account
- [ ] In the product editor, image upload says that it is switched off
- [ ] The activity log shows what you just did
- [ ] Search, comparison, one 3D view and dark mode work on a phone
- [ ] Vercel, **Logs**: no errors in the first hour, and the nightly maintenance run succeeded the next day

## Emergency: going back

**The shop is broken, the data is fine. About a minute.**

1. Vercel, **Deployments**, the one written down in step 2, **Instant Rollback**.
2. If there are drafts or archived products, v4.0.0 would sell them. In `mongosh`: `db.products.find({ status: { $in: ["draft", "archived"] } }, { name: 1, stock: 1 })`. Write the stock down, then set it to 0.
3. Check `/api/health`, the shop, and a sign-in.
4. In Git, afterwards: `git revert -m 1 <merge commit>`, for pull request 15 first, then 14. Never force-push. New versions only go live again after the rollback is undone in Vercel.

Leave the new fields, collections and indexes. The v4.0.0 server was run on data from this version and works, except:
- Products with options are sold as one product, at the lowest price and without the chosen option. Count those again after returning to v4.1.0.
- Orders marked `refunded` can be read, but not changed.

**The data is damaged.** Restoring **removes everything since the backup, including new orders and customers.** Only with the owner's decision.

1. Roll back in Vercel first, so that nobody writes.
2. Save the present state as well: `mongodump --uri="$env:MONGO_URI" --gzip --archive="$b\damaged.gz"`.
3. `mongorestore --uri="$env:MONGO_URI" --gzip --archive="$b\before.gz" --drop`
4. `npm --prefix server run -s counts -- --compare="$b\before.json"`: every line of the backup must say "same".
5. Copy newer orders over by hand from `damaged.gz`, restored on this computer.

`--drop` replaces the collections in the backup. Collections made later, such as `auditlogs`, stay.

## Turning uploads on later

`IMAGE_STORAGE_MODE=cloudinary` with `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`, first **only for Preview**, together with a separate test database. Upload, reorder and remove a picture there. Only then set it for Production. The code has never been used with a real account. Never give these names a `VITE_` prefix.

## Rehearsal

31 December 2026, on local test databases only. The v4.0.0 server created customers, orders, a coupon in use, a cart and stock. Then this version ran on them with the live shop's settings.

| Check | Result |
|---|---|
| Users, orders, coupons, carts after starting the new version | Identical, by fingerprint |
| After adding the products | Still identical. The 6 old products kept price, stock and text |
| Old password, old session, old orders, old cart, old coupon | Work |
| Added products | 11 new, 6 filled, 15 waiting, 0 conflicts. A second run changes nothing |
| Shown products | 17. None of the 15 others is in the shop, the database or the search |
| Going back: v4.0.0 on the new data | Shows the 17 products. Sign-in, earlier orders and cash on delivery work |
| Cash on delivery / online payment / uploads | Works / refused / refused |
| The PowerShell commands of this guide, tools 100.20.1: backup and trial restore | All 13 collections identical |
| Emergency restore after removing the orders and changing all prices | All 13 collections identical |

Not rehearsed: anything on Atlas or Vercel itself.
