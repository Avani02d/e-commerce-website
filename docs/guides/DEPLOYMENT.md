# Deployment

The shop runs as one Vercel project: the built client on Vercel's network, and the Express API as one function in Mumbai (`bom1`). The data is in MongoDB Atlas. Both are on free plans.

`vercel.json` holds the build commands, the routes, the headers and the daily maintenance run. `api/index.js` is the function; it starts the same Express app as the local server.

## How a change goes live

1. Open a pull request. Vercel builds a **preview** of it. Previews have no database, so they show the catalog, but nobody can sign in or order.
2. Wait for the GitHub checks and look at the preview.
3. Merge. **Every push to `main` goes live by itself**, including changes to documents only.
4. Do the [check after a deployment](#check-after-a-deployment).

Before merging something risky, read [Backup and rollback](BACKUP_AND_ROLLBACK.md): on the free plan, Vercel can go back one deployment only.

Vercel does not create database indexes. A version with new ones needs the [index step](../architecture/DATABASE.md#creating-indexes). No workflow merges or deploys anything by itself, Dependabot included.

## Setting up your own copy

1. **Atlas:** create a free cluster and a user with `readWrite` on one database only. Vercel's addresses change, so network access has to allow `0.0.0.0/0`. The password is then the only lock: use a long random one.
2. **Vercel:** import the repository and keep the root folder. The build settings come from `vercel.json`.
3. **Settings:** enter these for **Production** before the first deployment. All others are in [Configuration](CONFIGURATION.md).

   | Name | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGO_URI` | Atlas address with the database name |
   | `JWT_SECRET`, `CRON_SECRET` | Two different random values |
   | `CLIENT_URL` | The address of your shop, without a slash at the end |
   | `PAYMENT_MODE`, `EMAIL_MODE`, `IMAGE_STORAGE_MODE` | `disabled` |
   | `ALLOW_LIVE_PAYMENTS`, `VITE_ENABLE_PAYMENTS` | `false` |

4. **Previews:** enter the same switches, but **their own** `JWT_SECRET` and `CRON_SECRET`, and no `MONGO_URI`. The API refuses a preview that names the production database `shopwise-prod`.
5. **Deploy**, then create the indexes and add the products: [catalog migration](CATALOG_MIGRATION.md).
6. **Administrator:** register in the shop, then run `node server/scripts/promoteAdmin.js <email> --database=<name>`. It only reports; `--apply` writes.

## Check after a deployment

- `/api/health` answers `"ok":true` and `"database":"connected"`
- An unknown address under `/api/` answers 404 as JSON
- The shop shows the products with pictures, and one 3D view turns
- Opening `/products` and `/compare` directly works
- `/admin` is refused without an administrator
- Checkout offers no online payment
- Vercel's logs show no errors in the first hour

## Docker

The `Dockerfile` builds client and server into one image for other hosts: `docker build -t shopwise .` It listens on port 5000 and takes its [settings](CONFIGURATION.md) from environment variables.

`docker-compose.yml` only starts a local MongoDB.

Until 26 December 2026 the shop ran on Render. Its settings are in the [archive](../archive/render-migration/).
