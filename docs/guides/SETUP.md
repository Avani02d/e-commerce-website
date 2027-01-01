# Development setup

For running Shopwise+ on your own computer. Commands work in PowerShell and in a Unix shell unless noted.

## What you need

- Node.js 22 or newer. On Windows, avoid 24.15.0: it has a [known crash](TROUBLESHOOTING.md#nodejs-stops-without-a-message-on-windows).
- MongoDB 8 on `127.0.0.1:27017`, installed or through Docker.
- Chromium, only for the browser tests.

Never connect a development copy or a test to the production database.

## Steps

1. **Get the code and its packages**

   ```bash
   git clone https://github.com/Avani02d/e-commerce-website.git
   cd e-commerce-website
   npm ci
   npm ci --prefix client
   npm ci --prefix server
   ```

2. **Create the settings files**

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

   In `server/.env`, replace `JWT_SECRET` with a long random value. Everything else works as it is. Every setting is explained in [Configuration](CONFIGURATION.md).

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. **Start MongoDB**, if it is not running yet

   ```bash
   docker compose up -d mongo
   ```

4. **Add the demo products**

   ```bash
   npm --prefix server run seed:products              # only reports
   npm --prefix server run seed:products -- --apply   # writes
   ```

   Repeating it is safe. It adds what is missing and never changes prices, stock or orders.

5. **Start the shop**

   ```bash
   npm run dev
   ```

   The shop is at `http://localhost:5173` and the API at `http://localhost:5000/api/health`.

## An administrator

Register in the shop first, then:

```bash
npm --prefix server run make:admin -- you@example.com
```

Sign out and in again. The admin area is at `/admin`.

## Trying the online payment page

Set `PAYMENT_MODE=mock` in `server/.env` and `VITE_ENABLE_PAYMENTS=true` in `client/.env`, then restart. Mock payments move no money and are refused when `NODE_ENV=production`.

## Next

- [Testing](TESTING.md)
- [Contributing](../../CONTRIBUTING.md)
- [Troubleshooting](TROUBLESHOOTING.md)
