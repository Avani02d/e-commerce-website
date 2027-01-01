# Backup and rollback

The Atlas free plan makes no backups. Make one before every change to the live data.

Commands are for Windows PowerShell, started in the project folder. They need the [MongoDB Database Tools](https://www.mongodb.com/try/download/database-tools) (`winget install MongoDB.DatabaseTools`).

## Back up

A backup holds customers' personal data. Keep it outside the project and outside synchronized folders, and never commit or send it.

1. In Atlas, create a **temporary** user with the role `read` on the database `shopwise-prod` only. Nothing can go wrong with it: it cannot write.
2. Run the blocks one after another and read each answer.

```powershell
# A. A folder only you can open
$ErrorActionPreference = "Stop"
$b = "$HOME\shopwise-backup"; New-Item -ItemType Directory -Force $b | Out-Null
icacls $b /inheritance:r /grant:r "${env:USERNAME}:(OI)(CI)F" | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd-HHmm"
```

```powershell
# B. The address, hidden while you type and kept only in this window
$secret = Read-Host "Address of the live database" -AsSecureString
$env:MONGO_URI = [Net.NetworkCredential]::new("", $secret).Password
if ($env:MONGO_URI -notmatch "/shopwise-prod(\?|$)") { $env:MONGO_URI = ""; Write-Warning "Stop: /shopwise-prod is missing before the question mark" } else { "Address accepted" }
```

```powershell
# C. A fingerprint of every collection, then the backup
npm --prefix server run -s counts -- --save="$b\before-$stamp.json"
mongodump --uri="$env:MONGO_URI" --gzip --archive="$b\before-$stamp.gz"
"mongodump ended with $LASTEXITCODE (must be 0)"
Get-FileHash "$b\before-$stamp.gz" | Select-Object -ExpandProperty Hash | Set-Content "$b\before-$stamp.sha256"
```

```powershell
# D. Forget the live address, restore on this computer, compare
Remove-Item Env:MONGO_URI; $secret = $null
mongorestore --uri="mongodb://127.0.0.1:27017" --gzip --archive="$b\before-$stamp.gz" --nsFrom="shopwise-prod.*" --nsTo="shopwise_restore_check.*" --drop
$env:MONGO_URI = "mongodb://127.0.0.1:27017/shopwise_restore_check"
npm --prefix server run -s counts -- --compare="$b\before-$stamp.json"
Remove-Item Env:MONGO_URI
```

```powershell
# E. Remove the local copy
mongosh "mongodb://127.0.0.1:27017/shopwise_restore_check" --quiet --eval "db.dropDatabase()"
```

The backup is good if both commands ended with 0 and the comparison says "0 changed, 0 missing". `ratelimitcounters` may differ, and so may anything a visitor did in between. Then delete the temporary user.

## The shop is broken, the data is fine

1. **Vercel, Deployments, Instant Rollback.** It takes about a minute. On the free plan it offers only the deployment directly before the current one.
2. **Git**, for anything older: revert the merges, newest first, and push once.

   ```bash
   git revert -m 1 <merge commit>
   ```

   Never force-push and never move a tag. The older version is live after one build.
3. Check `/api/health`, the shop and a sign-in.

After an instant rollback, new versions only go live again once the rollback is undone in Vercel.

### Going back to v4.0.0

Revert every merge made after `90a544b`, newest first. For v4.1.0 alone these are `dc43320` and then `77ca6fc`; this was tried on a copy and gave exactly the files of v4.0.0.

v4.0.0 works with the newer data, with these exceptions:

- It would sell drafts and archived products. Set their stock to 0 first and write the old numbers down.
- Products with options are sold as one product, without the chosen option.
- Orders marked as refunded can be read, but not changed.

New fields, collections and indexes do no harm and can stay.

## The data is damaged

Restoring **removes everything since the backup, including new orders and customers.** Only the owner decides this.

1. Roll back in Vercel first if the code caused it, so that it does not happen again.
2. Save the present state: `mongodump --uri="$env:MONGO_URI" --gzip --archive="$b\damaged.gz"`
3. With a user that may write: `mongorestore --uri="$env:MONGO_URI" --gzip --archive="$b\before-<time>.gz" --drop`
4. Compare with the fingerprint, as in block D.
5. Copy newer orders over by hand from `damaged.gz`, restored on this computer.

## History

The steps used for v4.1.0, with their rehearsal, are in the [v4.1 release guide](../archive/v4.1/RELEASE_V4.1.md). Going back to Render is described in the [archive](../archive/render-migration/VERCEL_ROLLBACK_GUIDE.md) and no longer applies.
