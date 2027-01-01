# Maintenance

## Regular work

| When | What |
|---|---|
| Weekly | Open `/api/health`: it must say `"database":"connected"`. Look for errors in Vercel's logs |
| Monthly | `npm audit` in the root, `client/` and `server/`. Review Dependabot's pull requests. Look at the storage used in Atlas (limit 512 MB) |
| Before changing data | [Back up](BACKUP_AND_ROLLBACK.md#back-up) |
| Every few months, or after a suspicion | [Change the secrets](#changing-secrets) |

**Dependabot** proposes updates and never merges them. Merge them like any other change, with green checks: every merge into `main` goes live.

**The daily run** at 03:00 UTC releases expired stock reservations and works through the list of notifications. Vercel's logs show it as `/api/internal/maintenance/sweep`.

## Changing secrets

Never put a secret into chat, a screenshot, an issue or Git.

- **`JWT_SECRET`:** enter a new random value in Vercel for Production and redeploy. Everyone has to sign in again.
- **Database password:** change it in Atlas for the user `shopwise_app`, then update `MONGO_URI` in Vercel and redeploy at once. In between, the shop cannot reach its data.
- **`CRON_SECRET`:** enter a new value and redeploy. Vercel uses it by itself.

### Separate secrets for previews

A session signed by a preview would also be valid in the live shop while both use the same `JWT_SECRET`. Today nobody can sign in on a preview, because it has no database. Before giving previews one:

1. In Vercel, edit `JWT_SECRET` and untick **Preview**. If Vercel asks for the value again, cancel: a new Production value signs everyone out.
2. Add `JWT_SECRET` again with a new random value, only for **Preview**.
3. Do the same for `CRON_SECRET`.
4. Redeploy a preview. Use a separate Atlas project for its database, never a copy of live data.

## Demo data

- `npm --prefix server run seed:products` reports what is missing. With `-- --apply` it adds it, without changing prices, stock or orders.
- If demo orders used up the stock, cancel them in the admin area. The stock comes back once. Do not edit orders in the database.

## Switching the shop off

Pause or delete the Vercel project, then pause the Atlas cluster. Make a [backup](BACKUP_AND_ROLLBACK.md#back-up) first.
