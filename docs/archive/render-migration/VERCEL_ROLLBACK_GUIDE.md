# Shopwise+ — Vercel Migration Rollback Guide

> Archived. Current: [Backup and rollback](../../guides/BACKUP_AND_ROLLBACK.md).

This guide ensures zero-downtime recovery if an issue is discovered during or after migrating from Render to Vercel.

---

**v4.1.0** (catalog and admin area): see [RELEASE_V4.1.md](../v4.1/RELEASE_V4.1.md#emergency-going-back).

## Rolling back v4.0.0 (Cinematic Commerce Experience)

v4.0.0 changes the storefront only. There are no database, API, environment-variable or payment changes, so going back needs no data work.

1. **Fastest:** in Vercel, open **Deployments**, choose the last v3.1.0 deployment of `main` (commit `7f84fc4`) and select **Instant Rollback**.
2. **In Git:** revert the merge commit on `main` with `git revert -m 1 <merge commit>` and push. Do not force-push and do not move tags.
3. **Check:** the homepage headline is "Discover something worth keeping.", `/api/health` answers `"database":"connected"`, and a product page opens.
4. **Installed app:** pages are always fetched from the network first, so visitors get the old version on their next visit. The v3.1.0 service worker removes the `shopwise-static-v4` cache by itself.

After an instant rollback, Vercel stops assigning new `main` deployments to the live address until you undo the rollback or promote a deployment.

The rest of this guide covers the earlier move from Render to Vercel.

---

## 1. Safety Guarantees

- **MongoDB Atlas (`shopwise-prod`) is unchanged:** No destructive migrations, drops, or reseeding were performed.
- **Additive schema only:** The new `RateLimitCounter` collection is created automatically on demand and cleans itself up via its MongoDB TTL index (`expireAfterSeconds: 0`). Render ignores it cleanly.
- **Existing Release Tag Preserved:** Tag `v2.0.0` remains pinned at commit `bf1b9aa`.
- **Render Service Preserved:** `https://shopwise-q9d2.onrender.com` remains online and functional until explicit user approval is given to suspend or delete it.

---

## 2. Immediate Rollback Scenarios

### Scenario A: Issue Found in Vercel Preview (`feature/vercel-migration`)
1. Do **not** merge the PR into `main`.
2. Production on Render (`https://shopwise-q9d2.onrender.com`) is completely unaffected.
3. Fix the issue on `feature/vercel-migration`, push, and re-verify the new Preview deployment.

### Scenario B: Issue Found After Merging to `main` / Vercel Production Cutover
1. **Immediate traffic fallback:** Direct users back to `https://shopwise-q9d2.onrender.com` (verified healthy at `HTTP 200`, connected to `shopwise-prod`).
2. **Vercel instant rollback:** In Vercel Dashboard → **Deployments**, click **⋯** on the last healthy deployment → **Promote to Production** (or roll back the merge commit cleanly via `git revert`, never force-push).
3. **Atlas Network Access:** If `0.0.0.0/0` was temporarily enabled solely for Vercel and you decide to abandon Vercel, remove `0.0.0.0/0` in MongoDB Atlas → **Network Access** after confirming Render's outbound IPs remain allowlisted.

---

## 3. Dual-Deployment Safety Check (While Both Render & Vercel Are Live)

- Keep `PAYMENT_MODE=disabled` and `EMAIL_MODE=disabled` on both platforms during transition.
- `releaseExpiredOrders()` and `processPendingNotifications()` use atomic MongoDB `findOneAndUpdate` claims, so overlapping executions cannot double-restock inventory or double-release coupons.
- Do **not** delete or suspend the Render service until Vercel production QA passes and the user explicitly approves decommissioning.
- Do **not** delete the MongoDB Atlas `ShopwiseCluster` cluster.

---

## 4. Rollback Verification Checklist

- [ ] `GET https://shopwise-q9d2.onrender.com/api/health` returns `HTTP 200` with `"database":"connected"`
- [ ] Homepage, `/products`, search, AI demo, login, cart, and order history function on Render
- [ ] No unintended duplicate orders, stock mismatches, or active payment keys
- [ ] Any temporary `CRON_SECRET` / unused Vercel tokens revoked if abandoning Vercel
