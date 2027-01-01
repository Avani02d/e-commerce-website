# Releasing v4.1.0: catalog and admin area

> Archived. v4.1.0 was released on 1 January 2027. Current steps: [Backup and rollback](../../guides/BACKUP_AND_ROLLBACK.md), [Maintenance](../../guides/MAINTENANCE.md).

**The code is live since 31 December 2026 (`77ca6fc`). The 10 indexes were created on 1 January 2027. The 11 new products were added the same day. The administrator and the tag are still to come. Every step that writes to the live shop needs the owner's approval.** Commands are for Windows PowerShell, started in the project folder.

## Open points

| Point | Blocks the release? | What to do |
|---|---|---|
| Owner's approval | **Yes** | Each merge into `main` goes live at once |
| Backup of the live database | Done on 31 December 2026 | Repeat it if the fingerprint in step 5 differs. [Back up](#back-up-and-try-the-copy) |
| Real phones and Safari | Recommended first | [Device checklist](../../testing/DEVICE_CHECKLIST_V4.1.md) |
| Preview shares `JWT_SECRET` and `CRON_SECRET` with Production | Recommended first. **Required before a preview gets a database** | [Separate secrets](#separate-secrets-for-preview) |
| No permanent image storage | No | Uploads stay off and are refused with a message, never lost. [Turning them on](#turning-uploads-on-later) |
| 15 of 26 new products have no pictures | No | They are not written to the live database |
| **"Mark as refunded" pays nothing back** | No | It only records a refund. Send the money first, in the Razorpay dashboard or by hand, then mark the order |
| Existing reviews count as "to check" | No | Approve them in bulk |

## Environment variables

Nothing new is required and nothing in Production has to change. These must stay: `PAYMENT_MODE=disabled`, `VITE_ENABLE_PAYMENTS=false`, `ALLOW_LIVE_PAYMENTS=false`, `IMAGE_STORAGE_MODE=disabled`, `EMAIL_MODE=disabled`. `MONGO_URI` must stay limited to Production.

### Separate secrets for Preview

A session signed on a preview is also valid in the live shop while both use the same secret. Today nobody can sign in on a preview, because it has no database. **With a database it would matter:** v4.0.0 believes the role written in the session, so an administrator of the preview would be one in the live shop. v4.1.0 asks the database instead.

1. Make two new values, one per run: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Do not save them in the project or send them to anyone.
2. Vercel, project **shopwise-plus**, **Settings**, **Environment Variables**, `JWT_SECRET`, **Edit**: untick **Preview**, leave **Production** ticked and the value alone. Save.
   **If Vercel asks for the value again, cancel.** A new Production value signs out every customer.
3. **Add Environment Variable:** `JWT_SECRET`, the first new value, only **Preview** ticked.
4. The same for `CRON_SECRET` with the second value.
5. The list must show each name twice: once Production, once Preview.
6. Only new deployments use it. Redeploy a **preview**. Production needs no redeployment.

## A database for previews

Checked on 31 December 2026: `MONGO_URI` exists only for Production, so previews cannot reach live data. As a second lock, a preview refuses any address that names `shopwise-prod`. Without a database, previews show the 17 finished products, but nobody can sign in or order. To try that online too:

1. **First** [separate the secrets](#separate-secrets-for-preview).
2. In Atlas, make a **new project**, `shopwise-preview`, with its own free cluster. A separate project has its own users, so no password opens both. Add one user with `readWrite` on `shopwise-preview` only.
3. In Vercel, add `MONGO_URI` with the new address ending in `/shopwise-preview`, **only Preview** ticked. Leave the Production one alone.
4. Fill it from this computer. Enter the **preview** address as in block B below, without the `shopwise-prod` check:
   ```powershell
   npm --prefix server run indexes -- --apply --database=shopwise-preview
   npm --prefix server run seed:products -- --apply --database=shopwise-preview
   ```
   Both refuse any database with another name. The second must say 17 new, 15 waiting.
5. Redeploy the preview and register two made-up people there, such as `customer@example.com` and `admin@example.com`, with passwords used nowhere else. Then `npm --prefix server run make:admin -- admin@example.com`. This command does not ask for the database name, so check the address first.

Never copy live data into it. No real customers, orders or passwords.

## Install the backup tools

`winget install MongoDB.DatabaseTools`, then open a new PowerShell window. If `mongodump --version` is not found, add the tools for this window:

```powershell
$env:Path += ";" + (Get-ChildItem "C:\Program Files\MongoDB\Tools" -Recurse -Filter mongodump.exe | Select-Object -First 1).DirectoryName
```

Without winget: [download page](https://www.mongodb.com/try/download/database-tools), "Windows x86_64", MSI.

## Back up and try the copy

Atlas M0 makes no backups of its own. Choose a quiet moment. The files hold customers' personal data: they stay in your user folder, outside the project and outside OneDrive, and are never sent to anyone or committed.

**1. A user that can only read.** In Atlas, **Database Access**, **Add New Database User**: name `backup-reader`, a generated password, **Specific Privileges**: role `read` on database `shopwise-prod`. Choose **Temporary User**, 6 hours. Under **Connect**, **Drivers**, copy the address, put in this user and password, and write `/shopwise-prod` before the question mark: `mongodb+srv://<user>:<password>@<cluster>/shopwise-prod?...`. This user cannot change the shop, whatever goes wrong.

**2. Open Windows PowerShell in the folder that has the admin branch** (`e-commerce-admin` until everything is merged), so that the `counts` command exists. Paste each block and read its answer before the next one. The terminal of an editor such as Antigravity works too: open a new one, and type there yourself instead of letting an assistant do it.

```powershell
# A. Folder that only you can open
$ErrorActionPreference = "Stop"
$b = "$HOME\shopwise-backup"; New-Item -ItemType Directory -Force $b | Out-Null
icacls $b /inheritance:r /grant:r "${env:USERNAME}:(OI)(CI)F" | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd-HHmm"
$copy = "mongodb://127.0.0.1:27017/shopwise_restore_check"
```

```powershell
# B. The address. Shown as dots, kept only in this window, not in the command history
$secret = Read-Host "Address of the live database" -AsSecureString
$env:MONGO_URI = [Net.NetworkCredential]::new("", $secret).Password
if ($env:MONGO_URI -notmatch "/shopwise-prod(\?|$)") { $env:MONGO_URI = ""; Write-Warning "Stop: /shopwise-prod is missing before the question mark" } else { "Address accepted" }
```

```powershell
# C. Fingerprint of every collection, then the backup. Both only read
npm --prefix server run -s counts -- --save="$b\before-$stamp.json"
mongodump --uri="$env:MONGO_URI" --gzip --archive="$b\before-$stamp.gz"
"mongodump ended with $LASTEXITCODE (must be 0)"
Get-FileHash "$b\before-$stamp.gz" | Select-Object -ExpandProperty Hash | Set-Content "$b\before-$stamp.sha256"
Get-Item "$b\before-$stamp.*" | Select-Object Name, Length
```

```powershell
# D. Forget the live address before anything is written
Remove-Item Env:MONGO_URI; $secret = $null
```

```powershell
# E. Restore into a separate database on this computer, and compare
mongorestore --uri="mongodb://127.0.0.1:27017" --gzip --archive="$b\before-$stamp.gz" --nsFrom="shopwise-prod.*" --nsTo="shopwise_restore_check.*" --drop
"mongorestore ended with $LASTEXITCODE (must be 0)"
$env:MONGO_URI = $copy
npm --prefix server run -s counts -- --compare="$b\before-$stamp.json"
Remove-Item Env:MONGO_URI
```

```powershell
# F. Remove the copy. The address is written out, so this can only touch this computer
mongosh "mongodb://127.0.0.1:27017/shopwise_restore_check" --quiet --eval "db.dropDatabase()"
```

**The backup is good if** both commands ended with 0, `mongorestore` says "0 document(s) failed to restore", every line of the comparison says "same", and it says "0 changed, 0 missing". `ratelimitcounters` may differ, and so may anything a visitor did between the fingerprint and the backup. If anything else differs, do not release; repeat C to F.

**3. Afterwards:** delete `backup-reader` in Atlas if it is not gone already. Copy the folder to an encrypted drive if you have one. Later, `(Get-FileHash <file>).Hash` must equal the text in the `.sha256` file. Delete the backup when it is no longer needed.

While `mongodump` runs, its address is visible to programs of your own Windows account, for example in Task Manager. That is one more reason for the temporary user.

## Release

1. **Back up** as above. The trial restore must match. For the steps below that write, enter the owner's address as in block B, in a new window, with `$b` set to the same folder.
2. Vercel puts every push to `main` live by itself. The deployment to go back to is v4.0.0, commit `90a544b`. **On the Hobby plan Vercel can only roll back to the deployment directly before the current one**, so `main` is changed only once.
3. **Merge pull request 15 into the branch of 14.** Done on 31 December 2026 (`8557371`), not live. All checks of pull request 14 must be green on its last commit.
4. **Merge pull request 14 into `main`.** This goes live, catalog and admin area together. Both merges with **Create a merge commit**, not "Squash" and not "Rebase": squashing was tried on a copy and gives conflicts. Wait until Vercel says Ready, then check: `/api/health` says `"database":"connected"`, and the shop shows its six products.
5. **Fingerprint again**, before anything is written: `npm --prefix server run -s counts -- --compare="$b\before-<time>.json"`. Users, orders, coupons and carts must be "same", apart from what visitors did. If there are new customers or orders, make a new backup first.
6. Until the end of the checks, push nothing else to `main` and do not redeploy: that would use up the one step back.
7. **Indexes**, which Vercel does not create: `node server/scripts/checkIndexes.js --database=shopwise-prod`. It only reads. It must end with "10 missing, 0 problems": no index with other rules, no duplicates. After approval `npm --prefix server run indexes -- --apply --database=shopwise-prod`.
8. **Administrator.** The live database has no accounts yet, so register in the live shop first. Then `node server/scripts/promoteAdmin.js <email> --database=shopwise-prod`, which only reports, and the same with `--apply`. The database user needs only `find` and `update` on the collection `users`. Then sign out and in again. Email is switched off, so a forgotten password cannot be reset: keep it in a password manager.
9. **New products:** [CATALOG_MIGRATION.md](../../guides/CATALOG_MIGRATION.md), "Adding only the new products". The report must say 11 new, 6 present, 15 left out, 0 conflicts. This may also be done before step 8.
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

**After the second deployment of v4.1.0** (corrections and documents), Instant Rollback leads to the first one, `77ca6fc`, and not to v4.0.0. That is right for a fault in the second deployment. For v4.0.0, go back in Git: revert the newer merge first, then the older one, and push once: `git revert -m 1 <merge of the release documents>`, `git revert -m 1 77ca6fc`. Tried on a copy: the result is exactly v4.0.0. The live shop follows after one build. The steps below apply as well.

**The shop is broken, the data is fine. About a minute.**

1. Vercel, **Deployments**, v4.0.0 (`90a544b`), **Instant Rollback**. If it is not offered, because something was deployed in between, do step 4 at once: it brings v4.0.0 back in the time of one build.
2. If there are drafts or archived products, v4.0.0 would sell them. In `mongosh`: `db.products.find({ status: { $in: ["draft", "archived"] } }, { name: 1, stock: 1 })`. Write the stock down, then set it to 0.
3. Check `/api/health`, the shop, and a sign-in.
4. In Git, afterwards: `git revert -m 1 <merge commit of pull request 14 on main>`. This one revert removes both parts. Never force-push. New versions only go live again after the rollback is undone in Vercel.

Leave the new fields, collections and indexes. The v4.0.0 server was run on data from this version and works, except:
- Products with options are sold as one product, at the lowest price and without the chosen option. Count those again after returning to v4.1.0.
- Orders marked `refunded` can be read, but not changed.

**The data is damaged.** Restoring **removes everything since the backup, including new orders and customers.** Only with the owner's decision.

1. Roll back in Vercel first, so that nobody writes.
2. Save the present state as well: `mongodump --uri="$env:MONGO_URI" --gzip --archive="$b\damaged.gz"`.
3. This needs a user that may write; `backup-reader` cannot. `mongorestore --uri="$env:MONGO_URI" --gzip --archive="$b\before-<time>.gz" --drop`
4. `npm --prefix server run -s counts -- --compare="$b\before-<time>.json"`: every line of the backup must say "same".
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
